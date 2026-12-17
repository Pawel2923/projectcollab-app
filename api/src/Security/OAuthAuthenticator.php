<?php

namespace App\Security;

use App\Entity\User;
use App\Exception\OAuthException;
use App\Repository\UserRepository;
use App\Security\OAuth\OAuthProviderRegistry;
use App\Security\OAuth\OAuthRedirectUrlResolver;
use App\Security\OAuth\OAuthStateManager;
use App\Security\OAuth\OAuthStatePayload;
use App\Service\Auth\OAuthUserResolver;
use Gesdinet\JWTRefreshTokenBundle\Model\RefreshTokenManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Security\Http\Authentication\AuthenticationSuccessHandler;
use Lexik\Bundle\JWTAuthenticationBundle\Services\JWTTokenManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;
use Symfony\Component\Security\Core\Authentication\Token\TokenInterface;
use Symfony\Component\Security\Core\Exception\AuthenticationException;
use Symfony\Component\Security\Http\Authenticator\AbstractAuthenticator;
use Symfony\Component\Security\Http\Authenticator\Passport\Badge\UserBadge;
use Symfony\Component\Security\Http\Authenticator\Passport\Passport;
use Symfony\Component\Security\Http\Authenticator\Passport\SelfValidatingPassport;
use Throwable;

class OAuthAuthenticator extends AbstractAuthenticator
{
    private const string STATE_ATTRIBUTE = '_oauth_state';

    public function __construct(
        private readonly OAuthProviderRegistry $providerRegistry,
        private readonly OAuthStateManager $stateManager,
        private readonly OAuthRedirectUrlResolver $redirectUrlResolver,
        private readonly OAuthUserResolver $userResolver,
        private readonly AuthenticationSuccessHandler $authenticationSuccessHandler,
        private readonly RefreshTokenManagerInterface $refreshTokenManager,
        private readonly LoggerInterface $logger,
        private readonly ?JWTTokenManagerInterface $jwtManager = null,
        private readonly ?UserRepository $userRepository = null,
        private readonly ?HubInterface $hub = null,
    ) {
    }

    public function supports(Request $request): ?bool
    {
        return $request->attributes->get('_route') === 'auth_oauth_callback'
            && $request->isMethod('GET');
    }

    public function authenticate(Request $request): Passport
    {
        $provider = (string) $request->attributes->get('provider', '');

        $providerError = $request->query->get('error');
        if (is_string($providerError) && $providerError !== '') {
            if ($providerError === 'access_denied') {
                throw OAuthException::accessDenied('User denied OAuth access');
            }

            throw OAuthException::callbackFailed(sprintf('OAuth provider returned error "%s"', $providerError));
        }

        $statePayload = $this->stateManager->validateRequestState($request, $provider);
        $request->attributes->set(self::STATE_ATTRIBUTE, $statePayload);

        $code = $request->query->get('code');
        if (!is_string($code) || trim($code) === '') {
            throw OAuthException::callbackFailed('Missing authorization code');
        }

        $handler = $this->providerRegistry->get($provider);
        $callbackUrl = $this->redirectUrlResolver->getCallbackUrl($provider);
        $identity = $handler->exchangeAuthorizationCode($code, $callbackUrl, includeCalendarScopes: $statePayload->isLinkMode());

        if ($statePayload->isLinkMode()) {
            $linkedUser = $this->resolveAuthenticatedLinkUser($request, $statePayload);
            $this->userResolver->linkProviderToUser($linkedUser, $provider, $identity);

            return new SelfValidatingPassport(
                new UserBadge(
                    $linkedUser->getUserIdentifier(),
                    static fn () => $linkedUser,
                ),
            );
        }

        $email = trim((string) $identity->userData->getEmail());
        if ($email === '') {
            throw OAuthException::callbackFailed('OAuth provider did not return an email address');
        }

        return new SelfValidatingPassport(
            new UserBadge(
                $email,
                fn () => $this->userResolver->resolveUser($provider, $identity),
            ),
        );
    }

    public function onAuthenticationSuccess(Request $request, TokenInterface $token, string $firewallName): ?Response
    {
        $user = $token->getUser();
        $statePayload = $request->attributes->get(self::STATE_ATTRIBUTE);

        if ($statePayload instanceof OAuthStatePayload && $statePayload->isLinkMode()) {
            if ($user instanceof User) {
                $this->publishCalendarConnectionUpdate($user, $statePayload->provider);
            }

            $response = new RedirectResponse(
                $this->redirectUrlResolver->buildFrontendCalendarCallbackUrl(
                    $statePayload->redirectUrl,
                    connectedProvider: $statePayload->provider,
                ),
            );
            $response->headers->setCookie($this->stateManager->createClearCookie($request));

            return $response;
        }

        // Refresh-token cookies are scoped to /core-api/auth, so the browser sends any
        // pre-existing cookie to /core-api/auth/oauth/{provider}/callback. Revoke and strip it
        // so Gesdinet always mints a fresh refresh token bound to the newly authenticated user.
        $existingRefreshToken = $request->cookies->get('refresh_token');
        if (is_string($existingRefreshToken) && $existingRefreshToken !== '') {
            try {
                $staleToken = $this->refreshTokenManager->get($existingRefreshToken);
                if ($staleToken !== null) {
                    $this->refreshTokenManager->delete($staleToken);
                }
            } catch (Throwable $exception) {
                $this->logger->warning('Failed to revoke stale refresh token during OAuth sign-in', [
                    'error' => $exception->getMessage(),
                ]);
            }
            $request->cookies->remove('refresh_token');
        }

        $jwtResponse = $this->authenticationSuccessHandler->handleAuthenticationSuccess($user);

        $targetPath = $statePayload instanceof OAuthStatePayload ? $statePayload->redirectUrl : null;

        $response = new RedirectResponse($this->redirectUrlResolver->buildFrontendSuccessUrl($targetPath));

        foreach ($jwtResponse->headers->getCookies() as $cookie) {
            $response->headers->setCookie($cookie);
        }

        $response->headers->setCookie($this->stateManager->createClearCookie($request));

        return $response;
    }

    public function onAuthenticationFailure(Request $request, AuthenticationException $exception): ?Response
    {
        $errorCode = $this->resolveErrorCode($exception);

        $this->logger->warning('OAuth authentication failed', [
            'provider' => $request->attributes->get('provider'),
            'error_code' => $errorCode,
            'message' => $exception->getMessage(),
        ]);

        $statePayload = $request->attributes->get(self::STATE_ATTRIBUTE);
        if (!$statePayload instanceof OAuthStatePayload) {
            $rawState = $request->query->get('state');
            $statePayload = is_string($rawState) ? $this->stateManager->peekPayload($rawState) : null;
        }

        if ($statePayload instanceof OAuthStatePayload && $statePayload->isLinkMode()) {
            $response = new RedirectResponse(
                $this->redirectUrlResolver->buildFrontendCalendarCallbackUrl(
                    $statePayload->redirectUrl,
                    errorCode: $errorCode,
                ),
            );
            $response->headers->setCookie($this->stateManager->createClearCookie($request));

            return $response;
        }

        $origin = $statePayload?->origin ?? 'signin';
        $redirectUrl = $statePayload?->redirectUrl;

        $response = new RedirectResponse(
            $this->redirectUrlResolver->buildFrontendErrorUrl($errorCode, $origin, $redirectUrl),
        );
        $response->headers->setCookie($this->stateManager->createClearCookie($request));

        return $response;
    }

    private function resolveAuthenticatedLinkUser(Request $request, OAuthStatePayload $statePayload): User
    {
        if ($this->jwtManager === null || $this->userRepository === null) {
            throw OAuthException::configuration('OAuth account linking is not configured');
        }

        $jwtCookie = $request->cookies->get('token');
        if (!is_string($jwtCookie) || trim($jwtCookie) === '') {
            throw OAuthException::accessDenied('Active authenticated session is required to link a calendar');
        }

        try {
            $claims = $this->jwtManager->parse($jwtCookie);
        } catch (Throwable $exception) {
            throw OAuthException::accessDenied('Invalid authentication session during calendar linking', $exception);
        }

        $email = is_string($claims['email'] ?? null)
            ? trim($claims['email'])
            : (is_string($claims['username'] ?? null) ? trim($claims['username']) : '');

        if ($email === '') {
            throw OAuthException::accessDenied('Authenticated session is missing user identity');
        }

        $user = $this->userRepository->findOneBy(['email' => $email]);
        if (!$user instanceof User || $user->getId() !== $statePayload->linkUserId) {
            throw OAuthException::accessDenied('Authenticated user does not match calendar linking request');
        }

        return $user;
    }

    private function publishCalendarConnectionUpdate(User $user, string $provider): void
    {
        if ($this->hub === null || $user->getId() === null) {
            return;
        }

        try {
            $this->hub->publish(new Update(
                "/users/{$user->getId()}/calendar-sync",
                json_encode(['status' => 'connected', 'provider' => $provider], JSON_THROW_ON_ERROR),
                true,
            ));
            $this->hub->publish(new Update(
                "/users/{$user->getId()}/oauth",
                json_encode(['status' => 'updated', 'provider' => $provider], JSON_THROW_ON_ERROR),
                true,
            ));
        } catch (Throwable $exception) {
            $this->logger->warning('Failed to publish Mercure update after calendar OAuth link', [
                'userId' => $user->getId(),
                'provider' => $provider,
                'error' => $exception->getMessage(),
            ]);
        }
    }

    private function resolveErrorCode(AuthenticationException $exception): string
    {
        if ($exception instanceof OAuthException) {
            return $exception->getErrorCode();
        }

        $previous = $exception->getPrevious();
        if ($previous instanceof OAuthException) {
            return $previous->getErrorCode();
        }

        return OAuthException::ERROR_CALLBACK;
    }
}

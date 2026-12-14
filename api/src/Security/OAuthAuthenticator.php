<?php

namespace App\Security;

use App\Exception\OAuthException;
use App\Security\OAuth\OAuthProviderRegistry;
use App\Security\OAuth\OAuthRedirectUrlResolver;
use App\Security\OAuth\OAuthStateManager;
use App\Security\OAuth\OAuthStatePayload;
use App\Service\Auth\OAuthUserResolver;
use Gesdinet\JWTRefreshTokenBundle\Model\RefreshTokenManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Security\Http\Authentication\AuthenticationSuccessHandler;
use Psr\Log\LoggerInterface;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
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
        $identity = $handler->exchangeAuthorizationCode($code, $callbackUrl);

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

        $statePayload = $request->attributes->get(self::STATE_ATTRIBUTE);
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

        $origin = $statePayload?->origin ?? 'signin';
        $redirectUrl = $statePayload?->redirectUrl;

        $response = new RedirectResponse(
            $this->redirectUrlResolver->buildFrontendErrorUrl($errorCode, $origin, $redirectUrl),
        );
        $response->headers->setCookie($this->stateManager->createClearCookie($request));

        return $response;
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

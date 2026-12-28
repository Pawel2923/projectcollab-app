<?php

namespace App\Controller;

use App\Entity\RefreshToken;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Repository\UserRepository;
use App\Security\EmailVerifierInterface;
use App\Service\Account\UserDataExportService;
use App\Service\Account\UserErasureService;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use Lexik\Bundle\JWTAuthenticationBundle\Security\Http\Authentication\AuthenticationSuccessHandler;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/core-api/users/me')]
final class AccountController extends AbstractController
{
    public function __construct(
        private readonly UserDataExportService $exportService,
        private readonly UserErasureService $erasureService,
        private readonly UserRepository $userRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly EmailVerifierInterface $emailVerifier,
        private readonly AuthenticationSuccessHandler $authenticationSuccessHandler,
        private readonly LoggerInterface $logger,
        #[Autowire(env: 'COOKIE_DOMAIN')]
        private readonly string $cookieDomain = '',
        private readonly ?HubInterface $mercureHub = null,
        private readonly ?UserPasswordHasherInterface $passwordHasher = null,
    ) {
    }

    #[Route('/export', name: 'account_export', methods: ['GET'], priority: 10)]
    public function export(): Response
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return new JsonResponse(['detail' => 'Authentication required.'], Response::HTTP_UNAUTHORIZED);
        }

        $payload = $this->exportService->export($user);
        $date = UtcDateTime::now()->format('Y-m-d');

        $response = new JsonResponse($payload, Response::HTTP_OK);
        $response->headers->set('Content-Disposition', sprintf('attachment; filename="projectcollab-personal-data-%s.json"', $date));

        return $response;
    }

    #[Route('/oauth-connections', name: 'account_oauth_connections', methods: ['GET'], priority: 10)]
    public function oauthConnections(): Response
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return new JsonResponse(['detail' => 'Authentication required.'], Response::HTTP_UNAUTHORIZED);
        }

        $connections = $this->entityManager->getRepository(UserOAuth::class)->findBy(['user' => $user]);

        return new JsonResponse([
            'connections' => array_map(static fn (UserOAuth $oauth): array => [
                'provider' => $oauth->getProvider(),
                'providerEmail' => $oauth->getProviderEmail(),
                'lastSyncedAt' => $oauth->getLastSyncedAt()?->format(\DateTimeInterface::ATOM),
                'needsReauth' => $oauth->needsReauth(),
            ], $connections),
        ]);
    }

    #[Route('', name: 'account_update_profile', methods: ['PATCH'], priority: 10)]
    public function updateProfile(Request $request): Response
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return new JsonResponse(['detail' => 'Authentication required.'], Response::HTTP_UNAUTHORIZED);
        }

        try {
            $body = json_decode($request->getContent(), true, 512, JSON_THROW_ON_ERROR);
        } catch (\Throwable) {
            return new JsonResponse(['detail' => 'Invalid JSON payload.'], Response::HTTP_BAD_REQUEST);
        }

        if (!is_array($body)) {
            return new JsonResponse(['detail' => 'Invalid JSON payload.'], Response::HTTP_BAD_REQUEST);
        }

        $emailChanged = false;
        $previousEmail = $user->getEmail();

        if (array_key_exists('username', $body)) {
            $username = is_string($body['username']) ? trim($body['username']) : '';
            if ($username === '' || mb_strlen($username) > 255) {
                return new JsonResponse([
                    'detail' => 'Username must be between 1 and 255 characters.',
                    'violations' => [['propertyPath' => 'username', 'message' => 'Username must be between 1 and 255 characters.']],
                ], Response::HTTP_UNPROCESSABLE_ENTITY);
            }
            $user->setUsername($username);
        }

        if (array_key_exists('email', $body)) {
            $email = is_string($body['email'])
                ? ($body['email'] |> trim(...) |> mb_strtolower(...))
                : '';
            if ($email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false || mb_strlen($email) > 180) {
                return new JsonResponse([
                    'detail' => 'Please provide a valid email address.',
                    'violations' => [['propertyPath' => 'email', 'message' => 'Please provide a valid email address.']],
                ], Response::HTTP_UNPROCESSABLE_ENTITY);
            }

            if ($email !== mb_strtolower((string) $previousEmail)) {
                if ($user->hasPassword() && $this->passwordHasher !== null) {
                    $currentPassword = is_string($body['currentPassword'] ?? null) ? $body['currentPassword'] : '';
                    if ($currentPassword === '' || !$this->passwordHasher->isPasswordValid($user, $currentPassword)) {
                        return new JsonResponse([
                            'detail' => 'Current password is incorrect.',
                            'violations' => [['propertyPath' => 'currentPassword', 'message' => 'Current password is incorrect.']],
                        ], Response::HTTP_UNPROCESSABLE_ENTITY);
                    }
                }

                $existing = $this->userRepository->findOneBy(['email' => $email]);
                if ($existing instanceof User && $existing->getId() !== $user->getId()) {
                    return new JsonResponse([
                        'detail' => 'This email address is already in use.',
                        'violations' => [['propertyPath' => 'email', 'message' => 'This email address is already in use.']],
                    ], Response::HTTP_UNPROCESSABLE_ENTITY);
                }

                $user->setEmail($email);
                $user->setIsVerified(false);
                $emailChanged = true;
            }
        }

        $this->entityManager->flush();

        $authCookies = [];

        if ($emailChanged) {
            if (is_string($previousEmail) && $previousEmail !== '') {
                $tokens = $this->entityManager->getRepository(RefreshToken::class)->findBy(['username' => $previousEmail]);
                foreach ($tokens as $token) {
                    $this->entityManager->remove($token);
                }
                $this->entityManager->flush();
            }

            // Strip any pre-existing refresh_token cookie so Gesdinet always mints
            // a fresh refresh token bound to the user's new email identifier.
            $request->cookies->remove('refresh_token');
            $jwtResponse = $this->authenticationSuccessHandler->handleAuthenticationSuccess($user);
            $authCookies = $jwtResponse->headers->getCookies();

            $locale = is_string($body['locale'] ?? null) ? $body['locale'] : null;
            try {
                $this->emailVerifier->send($user, $locale);
            } catch (\Throwable $e) {
                $this->logger->error('Failed sending re-verification email after profile update', [
                    'user_id' => $user->getId(),
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $response = new JsonResponse([
            'id' => $user->getId(),
            'email' => $user->getEmail(),
            'username' => $user->getUsername(),
            'roles' => $user->getRoles(),
            'registeredAt' => $user->getRegisteredAt()?->format(\DateTimeInterface::ATOM),
            'isVerified' => $user->isVerified(),
            'hasPassword' => $user->hasPassword(),
            'termsAcceptedAt' => $user->getTermsAcceptedAt()?->format(\DateTimeInterface::ATOM),
            'privacyPolicyVersion' => $user->getPrivacyPolicyVersion(),
            'imageVersion' => $user->getImageVersion(),
            'imageUrl' => $user->getImageUrl(),
            'emailChanged' => $emailChanged,
        ]);

        foreach ($authCookies as $cookie) {
            $response->headers->setCookie($cookie);
        }

        return $response;
    }

    #[Route('', name: 'account_delete', methods: ['DELETE'], priority: 10)]
    public function deleteAccount(Request $request): Response
    {
        $user = $this->getUser();
        if (!$user instanceof User) {
            return new JsonResponse(['detail' => 'Authentication required.'], Response::HTTP_UNAUTHORIZED);
        }

        if ($user->hasPassword() && $this->passwordHasher !== null) {
            $rawContent = $request->getContent();
            $body = null;
            if ($rawContent !== '') {
                try {
                    $decoded = json_decode($rawContent, true, 512, JSON_THROW_ON_ERROR);
                    if (is_array($decoded)) {
                        $body = $decoded;
                    }
                } catch (\Throwable) {
                    return new JsonResponse(['detail' => 'Invalid JSON payload.'], Response::HTTP_BAD_REQUEST);
                }
            }

            $currentPassword = is_array($body) && is_string($body['currentPassword'] ?? null)
                ? $body['currentPassword']
                : '';

            if ($currentPassword === '' || !$this->passwordHasher->isPasswordValid($user, $currentPassword)) {
                return new JsonResponse([
                    'detail' => 'Current password is incorrect.',
                    'violations' => [['propertyPath' => 'currentPassword', 'message' => 'Current password is incorrect.']],
                ], Response::HTTP_UNPROCESSABLE_ENTITY);
            }
        }

        $this->erasureService->erase($user);

        $response = new Response(null, Response::HTTP_NO_CONTENT);
        $isSecure = $request->isSecure();
        $domain = $this->cookieDomain !== '' ? $this->cookieDomain : null;

        $response->headers->setCookie(
            Cookie::create('token', '', 1, '/', $domain, $isSecure, true, false, Cookie::SAMESITE_LAX)
        );
        $mercureCookieNames = array_unique(array_filter([
            $this->mercureHub?->getCookieName(),
            '__Secure-mercure_access_token',
            'mercure_access_token',
            'mercureAuthorization',
        ]));
        foreach ($mercureCookieNames as $cookieName) {
            $cookieSecure = $isSecure || str_starts_with($cookieName, '__Secure-') || str_starts_with($cookieName, '__Host-');
            $response->headers->setCookie(
                Cookie::create($cookieName, '', 1, '/', $domain, $cookieSecure, true, false, Cookie::SAMESITE_LAX)
            );
        }
        $response->headers->setCookie(
            Cookie::create('refresh_token', '', 1, '/core-api/auth', $domain, $isSecure, true, false, Cookie::SAMESITE_LAX)
        );
        $response->headers->setCookie(
            Cookie::create('refresh_token', '', 1, '/core-api/auth/refresh', $domain, $isSecure, true, false, Cookie::SAMESITE_LAX)
        );

        return $response;
    }
}

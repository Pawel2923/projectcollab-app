<?php

namespace App\Service\Calendar;

use App\Entity\UserOAuth;
use App\Exception\CalendarReauthRequiredException;
use App\Exception\CalendarTransientException;
use App\Security\OAuth\OAuthTokenEncryptor;
use App\Security\ProviderService;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use League\OAuth2\Client\Provider\Exception\IdentityProviderException;
use Psr\Log\LoggerInterface;
use Symfony\Component\Lock\LockFactory;
use Throwable;

final readonly class CalendarTokenManager
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private LoggerInterface $logger,
        private ProviderService $providerService,
        private OAuthTokenEncryptor $tokenEncryptor,
        private LockFactory $lockFactory,
    ) {
    }

    /**
     * Returns a valid decrypted access token, refreshing under a distributed lock when expired.
     *
     * @throws CalendarReauthRequiredException
     * @throws CalendarTransientException
     */
    public function getValidAccessToken(UserOAuth $userOAuth): string
    {
        $provider = (string) $userOAuth->getProvider();
        if ($userOAuth->needsReauth()) {
            throw new CalendarReauthRequiredException($provider, 'Calendar connection requires re-authentication.');
        }

        $storedAccess = $this->tokenEncryptor->decrypt($userOAuth->getAccessToken());
        $expiresAt = $userOAuth->getExpiresAt();

        if (
            is_string($storedAccess)
            && $storedAccess !== ''
            && $expiresAt !== null
            && $expiresAt > UtcDateTime::now()->modify('+5 minutes')
        ) {
            return $storedAccess;
        }

        $lock = $this->lockFactory->createLock('calendar_token_refresh:' . ($userOAuth->getId() ?? 'new'), 30.0);
        $lock->acquire(true);

        try {
            if ($userOAuth->getId() !== null && $this->entityManager->contains($userOAuth)) {
                $this->entityManager->refresh($userOAuth);
            }

            if ($userOAuth->needsReauth()) {
                throw new CalendarReauthRequiredException($provider, 'Calendar connection requires re-authentication.');
            }

            // Re-check expiration after acquiring lock in case another worker already refreshed it.
            $refreshedAccess = $this->tokenEncryptor->decrypt($userOAuth->getAccessToken());
            $refreshedExpiresAt = $userOAuth->getExpiresAt();
            if (
                is_string($refreshedAccess)
                && $refreshedAccess !== ''
                && $refreshedExpiresAt !== null
                && $refreshedExpiresAt > UtcDateTime::now()->modify('+5 minutes')
            ) {
                return $refreshedAccess;
            }

            $refreshToken = $this->tokenEncryptor->decrypt($userOAuth->getRefreshToken());
            if (!is_string($refreshToken) || $refreshToken === '') {
                $this->markReauthRequired($userOAuth, 'missing_refresh_token');
                throw new CalendarReauthRequiredException($provider, 'OAuth access token expired and no refresh token is stored.');
            }

            $this->logger->info('CalendarTokenManager: Refreshing OAuth access token', [
                'user_oauth_id' => $userOAuth->getId(),
                'provider' => $provider,
            ]);

            $oauthProvider = $this->providerService->getProviderClient($provider)->getOAuth2Provider();
            $newToken = $oauthProvider->getAccessToken('refresh_token', [
                'refresh_token' => $refreshToken,
            ]);

            $plainAccessToken = $newToken->getToken();
            $userOAuth->setAccessToken($this->tokenEncryptor->encrypt($plainAccessToken));

            if ($newToken->getRefreshToken()) {
                $userOAuth->setRefreshToken($this->tokenEncryptor->encrypt($newToken->getRefreshToken()));
            }

            if ($newToken->getExpires()) {
                $userOAuth->setExpiresAt(UtcDateTime::fromTimestamp((int) $newToken->getExpires()));
            }

            $userOAuth->setNeedsReauth(false);
            $userOAuth->setLastError(null);

            $this->entityManager->persist($userOAuth);
            $this->entityManager->flush();

            return $plainAccessToken;
        } catch (CalendarReauthRequiredException $exception) {
            throw $exception;
        } catch (IdentityProviderException $exception) {
            $body = $exception->getResponseBody();
            $errorStr = is_array($body)
                ? (string) ($body['error'] ?? $exception->getMessage())
                : (string) $exception->getMessage();

            $statusCode = $exception->getCode();
            if (
                str_contains(strtolower($errorStr), 'invalid_grant')
                || str_contains(strtolower($errorStr), 'invalid_client')
                || $statusCode === 400
                || $statusCode === 401
                || $statusCode === 403
            ) {
                $this->markReauthRequired($userOAuth, 'invalid_grant');
                throw new CalendarReauthRequiredException($provider, 'OAuth token refresh rejected by provider.', $exception);
            }

            throw new CalendarTransientException($provider, 'Temporary OAuth token refresh failure.', 503, $exception);
        } catch (Throwable $exception) {
            $this->logger->error('CalendarTokenManager: Unexpected token refresh error', [
                'user_oauth_id' => $userOAuth->getId(),
                'provider' => $provider,
                'error' => $exception->getMessage(),
            ]);

            throw new CalendarTransientException($provider, 'Failed to refresh OAuth token.', 503, $exception);
        } finally {
            $lock->release();
        }
    }

    private function markReauthRequired(UserOAuth $userOAuth, string $errorCode): void
    {
        $userOAuth->setNeedsReauth(true);
        $userOAuth->setLastError($errorCode);
        $this->entityManager->persist($userOAuth);
        $this->entityManager->flush();
    }
}

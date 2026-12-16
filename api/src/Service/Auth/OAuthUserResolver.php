<?php

namespace App\Service\Auth;

use App\Entity\User;
use App\Entity\UserOAuth;
use App\Exception\OAuthException;
use App\Repository\UserOAuthRepository;
use App\Repository\UserRepository;
use App\Security\OAuth\OAuthExchangedIdentity;
use App\Security\OAuth\OAuthTokenEncryptor;
use App\Util\UtcDateTime;
use DateTimeImmutable;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

final readonly class OAuthUserResolver
{
    public function __construct(
        private EntityManagerInterface $entityManager,
        private UserRepository $userRepository,
        private UserOAuthRepository $userOAuthRepository,
        private UserPasswordHasherInterface $passwordHasher,
        private ?OAuthTokenEncryptor $tokenEncryptor = null,
    ) {
    }

    public function resolveUser(string $provider, OAuthExchangedIdentity $identity): User
    {
        $providerId = trim($identity->userData->getId());
        $email = trim((string) $identity->userData->getEmail());

        if ($providerId === '' || $email === '') {
            throw OAuthException::callbackFailed('OAuth provider did not return required user identity fields');
        }

        if (!$identity->isEmailVerified) {
            throw OAuthException::accessDenied('OAuth provider email address is not verified');
        }

        $expiresDateTime = $identity->expiresAt !== null
            ? UtcDateTime::fromTimestamp($identity->expiresAt)
            : null;

        $userOAuth = $this->userOAuthRepository->findOneBy([
            'provider' => $provider,
            'providerId' => $providerId,
        ]);

        if ($userOAuth instanceof UserOAuth && $userOAuth->getUser() instanceof User) {
            $user = $userOAuth->getUser();
            $userOAuth->setProviderEmail($email);
            $this->updateOAuthTokens($userOAuth, $identity->accessToken, $identity->refreshToken, $expiresDateTime);
            $this->ensureUserProfileDefaults($user, $email, $identity->userData->getName());
            $this->entityManager->flush();

            return $user;
        }

        $user = $this->userRepository->findOneBy(['email' => $email]);
        if (!$user instanceof User) {
            $user = new User();
            $user->setEmail($email);
            $user->setPassword($this->passwordHasher->hashPassword($user, bin2hex(random_bytes(32))));
            $this->entityManager->persist($user);
        }

        $this->ensureUserProfileDefaults($user, $email, $identity->userData->getName());

        $userOAuth = new UserOAuth();
        $userOAuth->setProvider($provider);
        $userOAuth->setProviderId($providerId);
        $userOAuth->setProviderEmail($email);
        $userOAuth->setUser($user);
        $this->updateOAuthTokens($userOAuth, $identity->accessToken, $identity->refreshToken, $expiresDateTime);

        $this->entityManager->persist($userOAuth);
        $this->entityManager->flush();

        return $user;
    }

    public function linkProviderToUser(User $user, string $provider, OAuthExchangedIdentity $identity): UserOAuth
    {
        $providerId = trim($identity->userData->getId());
        $email = trim((string) $identity->userData->getEmail());

        if ($providerId === '' || $email === '') {
            throw OAuthException::callbackFailed('OAuth provider did not return required user identity fields');
        }

        if (!$identity->isEmailVerified) {
            throw OAuthException::accessDenied('OAuth provider email address is not verified');
        }

        $existingByProviderId = $this->userOAuthRepository->findOneBy([
            'provider' => $provider,
            'providerId' => $providerId,
        ]);

        if (
            $existingByProviderId instanceof UserOAuth
            && $existingByProviderId->getUser()?->getId() !== $user->getId()
        ) {
            throw OAuthException::alreadyLinked('This external calendar account is already linked to another ProjectCollab user');
        }

        $expiresDateTime = $identity->expiresAt !== null
            ? UtcDateTime::fromTimestamp($identity->expiresAt)
            : null;

        $userOAuth = $this->userOAuthRepository->findOneBy([
            'user' => $user,
            'provider' => $provider,
        ]);

        if (!$userOAuth instanceof UserOAuth) {
            $userOAuth = new UserOAuth();
            $userOAuth->setUser($user);
            $userOAuth->setProvider($provider);
            $this->entityManager->persist($userOAuth);
        }

        $userOAuth->setProviderId($providerId);
        $userOAuth->setProviderEmail($email);
        $this->updateOAuthTokens($userOAuth, $identity->accessToken, $identity->refreshToken, $expiresDateTime);

        $this->entityManager->flush();

        return $userOAuth;
    }

    private function updateOAuthTokens(
        UserOAuth $userOAuth,
        string $accessToken,
        ?string $refreshToken,
        ?DateTimeImmutable $expiresAt,
    ): void {
        $encryptedAccess = $this->tokenEncryptor !== null
            ? $this->tokenEncryptor->encrypt($accessToken)
            : $accessToken;
        $userOAuth->setAccessToken($encryptedAccess);

        if ($refreshToken !== null && $refreshToken !== '') {
            $encryptedRefresh = $this->tokenEncryptor !== null
                ? $this->tokenEncryptor->encrypt($refreshToken)
                : $refreshToken;
            $userOAuth->setRefreshToken($encryptedRefresh);
        }

        if ($expiresAt !== null) {
            $userOAuth->setExpiresAt($expiresAt);
        }

        $userOAuth->setNeedsReauth(false);
        $userOAuth->setLastError(null);
    }

    private function ensureUserProfileDefaults(User $user, string $email, ?string $displayName): void
    {
        if (!$user->isVerified()) {
            $user->setIsVerified(true);
        }

        if (trim((string) $user->getUsername()) === '') {
            $trimmedName = trim((string) $displayName);
            $fallbackUsername = $trimmedName !== '' ? $trimmedName : explode('@', $email)[0];
            $user->setUsername($fallbackUsername);
        }
    }
}

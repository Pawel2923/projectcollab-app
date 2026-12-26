<?php

namespace App\Service\Account;

use App\Entity\ChatMember;
use App\Entity\OrganizationMember;
use App\Entity\ProjectMember;
use App\Entity\RefreshToken;
use App\Entity\ResetPasswordRequest;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;

final readonly class UserErasureService
{
    public const string ANONYMIZED_USERNAME = 'Deleted User';

    public function __construct(
        private EntityManagerInterface $entityManager,
        private UserPasswordHasherInterface $passwordHasher,
        private ?ProfileImageStorage $profileImageStorage = null,
    ) {
    }

    /**
     * Erases the user's PII, credentials, OAuth grants, active tokens, and memberships,
     * while anonymizing the User record in-place so collaborative history (issues,
     * comments, chat messages, sprints, audit logs) remains intact as "Deleted User".
     */
    public function erase(User $user): void
    {
        $originalEmail = $user->getEmail();
        $previousImagePath = $user->getImagePath();

        $this->entityManager->wrapInTransaction(function () use ($user, $originalEmail): void {
            if (is_string($originalEmail) && $originalEmail !== '') {
                $refreshTokens = $this->entityManager
                    ->getRepository(RefreshToken::class)
                    ->findBy(['username' => $originalEmail]);
                foreach ($refreshTokens as $token) {
                    $this->entityManager->remove($token);
                }
            }

            $resetRequests = $this->entityManager
                ->getRepository(ResetPasswordRequest::class)
                ->findBy(['user' => $user]);
            foreach ($resetRequests as $resetRequest) {
                $this->entityManager->remove($resetRequest);
            }

            $oauthAccounts = $this->entityManager
                ->getRepository(UserOAuth::class)
                ->findBy(['user' => $user]);
            foreach ($oauthAccounts as $oauthAccount) {
                $this->entityManager->remove($oauthAccount);
            }

            foreach ($this->entityManager->getRepository(ChatMember::class)->findBy(['member' => $user]) as $chatMember) {
                $this->entityManager->remove($chatMember);
            }

            foreach ($this->entityManager->getRepository(ProjectMember::class)->findBy(['member' => $user]) as $projectMember) {
                $this->entityManager->remove($projectMember);
            }

            foreach ($this->entityManager->getRepository(OrganizationMember::class)->findBy(['member' => $user]) as $orgMember) {
                $this->entityManager->remove($orgMember);
            }

            foreach ($user->getIssues()->toArray() as $issue) {
                $issue->removeAssignee($user);
            }

            $suffix = bin2hex(random_bytes(8));
            $anonymizedEmail = sprintf('deleted-user-%d-%s@anonymized.invalid', (int) $user->getId(), $suffix);

            $user->setEmail($anonymizedEmail);
            $user->setUsername(self::ANONYMIZED_USERNAME);
            $user->setPassword($this->passwordHasher->hashPassword($user, bin2hex(random_bytes(32))));
            $user->setPlainPassword(null);
            $user->setRoles(['ROLE_DELETED']);
            $user->setIsVerified(false);
            $user->setImagePath(null);
            $user->setImageVersion(null);
            $user->setDeletedAt(UtcDateTime::now());
        });

        $this->profileImageStorage?->deleteNonBlocking($previousImagePath, $user->getId());
    }
}

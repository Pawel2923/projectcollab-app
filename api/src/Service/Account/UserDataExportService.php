<?php

namespace App\Service\Account;

use App\Entity\ChatMember;
use App\Entity\Comment;
use App\Entity\Issue;
use App\Entity\Message;
use App\Entity\OrganizationMember;
use App\Entity\ProjectMember;
use App\Entity\RoleChangeLog;
use App\Entity\User;
use App\Entity\UserOAuth;
use App\Util\UtcDateTime;
use DateTimeInterface;
use Doctrine\ORM\EntityManagerInterface;

final readonly class UserDataExportService
{
    public function __construct(
        private EntityManagerInterface $entityManager,
    ) {
    }

    /**
     * Builds a GDPR Art. 15 & Art. 20 portable export of the user's personal data.
     * Excludes secrets such as password hashes and OAuth access/refresh tokens.
     *
     * @return array<string, mixed>
     */
    public function export(User $user): array
    {
        $oauthConnections = $this->entityManager->getRepository(UserOAuth::class)->findBy(['user' => $user]);
        $orgMemberships = $this->entityManager->getRepository(OrganizationMember::class)->findBy(['member' => $user]);
        $projectMemberships = $this->entityManager->getRepository(ProjectMember::class)->findBy(['member' => $user]);
        $chatMemberships = $this->entityManager->getRepository(ChatMember::class)->findBy(['member' => $user]);
        $comments = $this->entityManager->getRepository(Comment::class)->findBy(['commenter' => $user]);
        $messages = $this->entityManager->getRepository(Message::class)->findBy(['senderUser' => $user]);
        $reportedIssues = $this->entityManager->getRepository(Issue::class)->findBy(['reporter' => $user]);
        $roleLogs = $this->entityManager->getRepository(RoleChangeLog::class)->findBy(['member' => $user]);

        return [
            'exportedAt' => UtcDateTime::now()->format(DateTimeInterface::ATOM),
            'profile' => [
                'id' => $user->getId(),
                'email' => $user->getEmail(),
                'username' => $user->getUsername(),
                'roles' => $user->getRoles(),
                'isVerified' => $user->isVerified(),
                'registeredAt' => $user->getRegisteredAt()?->format(DateTimeInterface::ATOM),
                'termsAcceptedAt' => $user->getTermsAcceptedAt()?->format(DateTimeInterface::ATOM),
                'privacyPolicyVersion' => $user->getPrivacyPolicyVersion(),
            ],
            'oauthConnections' => array_map(static fn (UserOAuth $oauth): array => [
                'provider' => $oauth->getProvider(),
                'providerEmail' => $oauth->getProviderEmail(),
                'lastSyncedAt' => $oauth->getLastSyncedAt()?->format(DateTimeInterface::ATOM),
                'needsReauth' => $oauth->needsReauth(),
            ], $oauthConnections),
            'organizationMemberships' => array_map(static fn (OrganizationMember $member): array => [
                'organizationId' => $member->getOrganization()?->getId(),
                'organizationName' => $member->getOrganization()?->getName(),
                'role' => $member->getRole()?->getValue(),
                'joinedAt' => $member->getJoinedAt()?->format(DateTimeInterface::ATOM),
                'isBlocked' => $member->isBlocked(),
            ], $orgMemberships),
            'projectMemberships' => array_map(static fn (ProjectMember $member): array => [
                'projectId' => $member->getProject()?->getId(),
                'projectName' => $member->getProject()?->getName(),
                'role' => $member->getRole()?->getValue(),
                'joinedAt' => $member->getJoinedAt()?->format(DateTimeInterface::ATOM),
                'isBlocked' => $member->isBlocked(),
            ], $projectMemberships),
            'chatMemberships' => array_map(static fn (ChatMember $member): array => [
                'chatId' => $member->getChat()?->getId(),
                'chatName' => $member->getChat()?->getName(),
                'joinedAt' => $member->getJoinedAt()?->format(DateTimeInterface::ATOM),
            ], $chatMemberships),
            'reportedIssues' => array_map(static fn (Issue $issue): array => [
                'id' => $issue->getId(),
                'key' => $issue->getKey(),
                'title' => $issue->getTitle(),
                'createdAt' => $issue->getCreatedAt()?->format(DateTimeInterface::ATOM),
            ], $reportedIssues),
            'authoredComments' => array_map(static fn (Comment $comment): array => [
                'id' => $comment->getId(),
                'issueId' => $comment->getIssue()?->getId(),
                'content' => $comment->getContent(),
                'createdAt' => $comment->getCreatedAt()?->format(DateTimeInterface::ATOM),
                'updatedAt' => $comment->getUpdatedAt()?->format(DateTimeInterface::ATOM),
            ], $comments),
            'authoredMessages' => array_map(static fn (Message $message): array => [
                'id' => $message->getId(),
                'chatId' => $message->getChat()?->getId(),
                'content' => $message->getContent(),
                'createdAt' => $message->getCreatedAt()?->format(DateTimeInterface::ATOM),
                'updatedAt' => $message->getUpdatedAt()?->format(DateTimeInterface::ATOM),
            ], $messages),
            'roleChangeLogs' => array_map(static fn (RoleChangeLog $log): array => [
                'entityType' => $log->getEntityType(),
                'entityId' => $log->getEntityId(),
                'oldRole' => $log->getOldRole(),
                'newRole' => $log->getNewRole(),
                'changedAt' => $log->getChangedAt()?->format(DateTimeInterface::ATOM),
            ], $roleLogs),
        ];
    }
}

<?php

namespace App\State\OrganizationInvitation;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\DTO\OrganizationInvitation\CreateOrganizationInvitationInput;
use App\Entity\Organization;
use App\Entity\OrganizationInvitation;
use App\Entity\User;
use App\Exception\IncorrectProcessorDataException;
use App\Repository\OrganizationInvitationRepository;
use App\Repository\OrganizationRepository;
use App\Service\Organization\InvitationCodeGenerator;
use App\Util\UtcDateTime;
use Doctrine\ORM\EntityManagerInterface;
use RuntimeException;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * @implements ProcessorInterface<CreateOrganizationInvitationInput, OrganizationInvitation>
 */
final readonly class OrganizationInvitationCreateProcessor implements ProcessorInterface
{
    private const int MAX_CODE_GENERATION_ATTEMPTS = 10;

    public function __construct(
        private EntityManagerInterface           $entityManager,
        private OrganizationRepository           $organizationRepository,
        private OrganizationInvitationRepository $invitationRepository,
        private InvitationCodeGenerator          $codeGenerator,
        private Security                         $security,
    ) {
    }

    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): OrganizationInvitation
    {
        if (!$data instanceof CreateOrganizationInvitationInput) {
            throw new IncorrectProcessorDataException('Expected CreateOrganizationInvitationInput.');
        }

        $user = $this->security->getUser();
        if (!$user instanceof User) {
            throw new AccessDeniedHttpException('Authentication required.');
        }

        $organization = $data->organizationId !== null
            ? $this->organizationRepository->find($data->organizationId)
            : null;

        if (!$organization instanceof Organization || $organization->isArchived()) {
            throw new NotFoundHttpException('Organization not found.');
        }

        if (!$this->security->isGranted('ORGANIZATION_ADMIN', $organization)) {
            throw new AccessDeniedHttpException('Only organization administrators can create invitations.');
        }

        $code = $this->generateUniqueCode();
        $now = UtcDateTime::now();
        $expiresAt = $data->expiresInHours !== null
            ? $now->modify(sprintf('+%d hours', $data->expiresInHours))
            : null;

        $invitation = (new OrganizationInvitation())
            ->setOrganization($organization)
            ->setCode($code)
            ->setCreatedBy($user)
            ->setCreatedAt($now)
            ->setExpiresAt($expiresAt)
            ->setMaxUses($data->maxUses)
            ->setUsesCount(0)
            ->setIsRevoked(false);

        $this->entityManager->persist($invitation);
        $this->entityManager->flush();

        return $invitation;
    }

    private function generateUniqueCode(): string
    {
        for ($attempt = 0; $attempt < self::MAX_CODE_GENERATION_ATTEMPTS; ++$attempt) {
            $candidate = $this->codeGenerator->generate();
            if ($this->invitationRepository->findOneByCode($candidate) === null) {
                return $candidate;
            }
        }

        throw new RuntimeException('Unable to generate a unique organization invitation code.');
    }
}

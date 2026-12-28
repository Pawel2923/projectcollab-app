<?php

namespace App\State\Auth;

use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use ApiPlatform\Validator\Exception\ValidationException;
use App\Entity\RefreshToken;
use App\Entity\User;
use App\Service\Auth\UserPasswordHasherService;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\PasswordHasher\Hasher\UserPasswordHasherInterface;
use Symfony\Component\Validator\ConstraintViolation;
use Symfony\Component\Validator\ConstraintViolationList;

final readonly class UserPasswordProcessor implements ProcessorInterface
{
    public function __construct(
        private ProcessorInterface $processor,
        private UserPasswordHasherService $userPasswordHasherService,
        private ?UserPasswordHasherInterface $passwordHasher = null,
        private ?Security $security = null,
        private ?EntityManagerInterface $entityManager = null,
    ) {
    }

    /**
     * @param User $data
     * @param Operation $operation
     * @param array<string, mixed> $uriVariables
     * @param array<string, mixed> $context
     * @return User
     */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): User
    {
        $passwordChanged = false;

        if ($data instanceof User) {
            $plainPassword = $data->getPlainPassword();
            if ($plainPassword !== null && $plainPassword !== '') {
                $isAdmin = $this->security?->isGranted('ROLE_ADMIN') ?? false;
                if (!$isAdmin && $data->hasPassword() && $this->passwordHasher !== null) {
                    $currentPassword = $data->getCurrentPassword();
                    if (
                        !is_string($currentPassword)
                        || $currentPassword === ''
                        || !$this->passwordHasher->isPasswordValid($data, $currentPassword)
                    ) {
                        $violation = new ConstraintViolation(
                            message: 'Current password is incorrect.',
                            messageTemplate: 'Current password is incorrect.',
                            parameters: [],
                            root: $data,
                            propertyPath: 'currentPassword',
                            invalidValue: null,
                        );
                        throw new ValidationException(new ConstraintViolationList([$violation]));
                    }
                }

                $this->userPasswordHasherService->hashPassword($data);
                $data->setHasPassword(true);
                $passwordChanged = true;
            } else {
                $this->userPasswordHasherService->hashPassword($data);
            }

            $data->setCurrentPassword(null);
        }

        $result = $this->processor->process($data, $operation, $uriVariables, $context);

        if ($passwordChanged && $data instanceof User && $this->entityManager !== null) {
            $email = $data->getEmail();
            if (is_string($email) && $email !== '') {
                $tokens = $this->entityManager
                    ->getRepository(RefreshToken::class)
                    ->findBy(['username' => $email]);
                if ($tokens !== []) {
                    foreach ($tokens as $token) {
                        $this->entityManager->remove($token);
                    }
                    $this->entityManager->flush();
                }
            }
        }

        return $result;
    }
}

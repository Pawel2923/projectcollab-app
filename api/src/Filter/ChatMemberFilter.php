<?php

declare(strict_types=1);

namespace App\Filter;

use ApiPlatform\Doctrine\Orm\Filter\AbstractFilter;
use ApiPlatform\Doctrine\Orm\Util\QueryNameGeneratorInterface;
use ApiPlatform\Metadata\Operation;
use App\Entity\Chat;
use App\Entity\ChatMember;
use Doctrine\ORM\QueryBuilder;

final class ChatMemberFilter extends AbstractFilter
{
    public const string PROPERTY = 'chatMembers.member';

    protected function filterProperty(
        string $property,
        mixed $value,
        QueryBuilder $queryBuilder,
        QueryNameGeneratorInterface $queryNameGenerator,
        string $resourceClass,
        ?Operation $operation = null,
        array $context = []
    ): void {
        if ($resourceClass !== Chat::class || $property !== self::PROPERTY || $value === null || $value === '') {
            return;
        }

        $memberIds = $this->extractMemberIds($value);
        if ($memberIds === []) {
            return;
        }

        $rootAlias = $queryBuilder->getRootAliases()[0];
        $subqueryAlias = $queryNameGenerator->generateJoinAlias('cm_filter');
        $paramName = $queryNameGenerator->generateParameterName('chatMemberUser');

        if (\count($memberIds) === 1) {
            $queryBuilder
                ->andWhere(\sprintf(
                    'EXISTS (SELECT 1 FROM %s %s WHERE %s.chat = %s AND IDENTITY(%s.member) = :%s)',
                    ChatMember::class,
                    $subqueryAlias,
                    $subqueryAlias,
                    $rootAlias,
                    $subqueryAlias,
                    $paramName
                ))
                ->setParameter($paramName, $memberIds[0]);

            return;
        }

        $queryBuilder
            ->andWhere(\sprintf(
                'EXISTS (SELECT 1 FROM %s %s WHERE %s.chat = %s AND IDENTITY(%s.member) IN (:%s))',
                ChatMember::class,
                $subqueryAlias,
                $subqueryAlias,
                $rootAlias,
                $subqueryAlias,
                $paramName
            ))
            ->setParameter($paramName, $memberIds);
    }

    public function getDescription(string $resourceClass): array
    {
        if ($resourceClass !== Chat::class) {
            return [];
        }

        return [
            self::PROPERTY => [
                'property' => self::PROPERTY,
                'type' => 'string',
                'required' => false,
                'description' => 'Filter chats by participant user ID or IRI without truncating hydrated chatMembers.',
            ],
        ];
    }

    /**
     * @return list<int>
     */
    private function extractMemberIds(mixed $raw): array
    {
        $values = \is_array($raw) ? $raw : [$raw];
        $ids = [];

        foreach ($values as $item) {
            if (\is_int($item) && $item > 0) {
                $ids[$item] = $item;
                continue;
            }
            if (!\is_string($item)) {
                continue;
            }
            $trimmed = trim($item);
            if (ctype_digit($trimmed)) {
                $parsed = (int) $trimmed;
                if ($parsed > 0) {
                    $ids[$parsed] = $parsed;
                }
                continue;
            }
            if (preg_match('#/users/(\d+)/?$#', $trimmed, $matches) === 1) {
                $parsed = (int) $matches[1];
                if ($parsed > 0) {
                    $ids[$parsed] = $parsed;
                }
            }
        }

        return array_values($ids);
    }
}

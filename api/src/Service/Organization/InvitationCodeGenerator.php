<?php

namespace App\Service\Organization;

use Uri\Rfc3986\Uri;

final readonly class InvitationCodeGenerator
{
    public const string ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    public const int CODE_LENGTH = 12;

    #[\NoDiscard]
    public function generate(): string
    {
        $maxIndex = strlen(self::ALPHABET) - 1;
        $code = '';

        for ($i = 0; $i < self::CODE_LENGTH; ++$i) {
            $code .= self::ALPHABET[random_int(0, $maxIndex)];
        }

        return $code;
    }

    #[\NoDiscard]
    public function normalize(string $rawInput): string
    {
        $trimmed = trim($rawInput);
        if ($trimmed === '') {
            return '';
        }

        // Allow pasting full invite URLs or paths like /spa/organizations/join/ABCD-EFGH-JKMN
        if (str_contains($trimmed, '/')) {
            $uri = Uri::parse($trimmed);
            $parsedPath = $uri?->getPath();
            $parsedQuery = $uri?->getQuery();

            if (is_string($parsedQuery) && $parsedQuery !== '') {
                parse_str($parsedQuery, $queryParams);
                if (isset($queryParams['code']) && is_string($queryParams['code'])) {
                    $trimmed = $queryParams['code'];
                }
            }

            if (str_contains($trimmed, '/') && is_string($parsedPath) && $parsedPath !== '') {
                $lastSegment = $parsedPath
                    |> trim(?, '/')
                    |> explode('/', ?)
                    |> array_filter(...)
                    |> array_last(...);
                if (is_string($lastSegment) && $lastSegment !== '') {
                    $trimmed = urldecode($lastSegment);
                }
            }
        }

        $withoutSeparators = preg_replace('/[\s\-]+/', '', $trimmed) ?? '';

        return strtoupper($withoutSeparators);
    }
}

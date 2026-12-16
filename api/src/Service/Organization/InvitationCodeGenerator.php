<?php

namespace App\Service\Organization;

final readonly class InvitationCodeGenerator
{
    public const string ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    public const int CODE_LENGTH = 12;

    public function generate(): string
    {
        $maxIndex = strlen(self::ALPHABET) - 1;
        $code = '';

        for ($i = 0; $i < self::CODE_LENGTH; ++$i) {
            $code .= self::ALPHABET[random_int(0, $maxIndex)];
        }

        return $code;
    }

    public function normalize(string $rawInput): string
    {
        $trimmed = trim($rawInput);
        if ($trimmed === '') {
            return '';
        }

        // Allow pasting full invite URLs or paths like /spa/organizations/join/ABCD-EFGH-JKMN
        if (str_contains($trimmed, '/')) {
            $parsedPath = parse_url($trimmed, PHP_URL_PATH);
            $parsedQuery = parse_url($trimmed, PHP_URL_QUERY);

            if (is_string($parsedQuery) && $parsedQuery !== '') {
                parse_str($parsedQuery, $queryParams);
                if (isset($queryParams['code']) && is_string($queryParams['code'])) {
                    $trimmed = $queryParams['code'];
                }
            }

            if (str_contains($trimmed, '/') && is_string($parsedPath) && $parsedPath !== '') {
                $segments = array_values(array_filter(explode('/', trim($parsedPath, '/'))));
                $lastSegment = end($segments);
                if (is_string($lastSegment) && $lastSegment !== '') {
                    $trimmed = urldecode($lastSegment);
                }
            }
        }

        $withoutSeparators = preg_replace('/[\s\-]+/', '', $trimmed) ?? '';

        return strtoupper($withoutSeparators);
    }
}

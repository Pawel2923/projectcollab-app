<?php

declare(strict_types=1);

namespace App\Service\Attachment;

readonly class AttachmentFilenameResolver
{
    public const int MAX_FILENAME_LENGTH = 255;

    public function sanitize(string $rawClientName): string
    {
        $normalized = str_replace('\\', '/', $rawClientName);
        $segments = array_values(array_filter(explode('/', $normalized), static fn (string $segment): bool => $segment !== ''));
        $basename = $segments === [] ? '' : $segments[count($segments) - 1];

        $cleaned = preg_replace('/[\x00-\x1F\x7F]/', '', $basename);
        $cleaned = trim(is_string($cleaned) ? $cleaned : '');

        if ($cleaned === '' || $cleaned === '.' || $cleaned === '..') {
            return 'attachment';
        }

        return $this->truncatePreservingExtension($cleaned, self::MAX_FILENAME_LENGTH);
    }

    /**
     * @param list<string> $existingNames
     */
    public function resolveUniqueName(string $rawClientName, array $existingNames): string
    {
        $candidate = $this->sanitize($rawClientName);

        $existingLookup = [];
        foreach ($existingNames as $existingName) {
            $existingLookup[mb_strtolower($existingName, 'UTF-8')] = true;
        }

        if (!isset($existingLookup[mb_strtolower($candidate, 'UTF-8')])) {
            return $candidate;
        }

        ['base' => $base, 'extension' => $extension] = $this->splitNameAndExtension($candidate);

        $counter = 2;
        while (true) {
            $suffix = sprintf(' (%d)', $counter);
            $extensionLength = mb_strlen($extension, 'UTF-8');
            $suffixLength = mb_strlen($suffix, 'UTF-8');

            if ($extensionLength + $suffixLength >= self::MAX_FILENAME_LENGTH) {
                $attempt = mb_substr($base, 0, max(1, self::MAX_FILENAME_LENGTH - $suffixLength), 'UTF-8').$suffix;
            } else {
                $maxBaseLength = self::MAX_FILENAME_LENGTH - $extensionLength - $suffixLength;
                $truncatedBase = mb_substr($base, 0, max(1, $maxBaseLength), 'UTF-8');
                $attempt = $truncatedBase.$suffix.$extension;
            }

            if (!isset($existingLookup[mb_strtolower($attempt, 'UTF-8')])) {
                return $attempt;
            }

            ++$counter;
        }
    }

    public function buildAsciiFallback(string $filename): string
    {
        $transliterated = $filename;
        if (function_exists('transliterator_transliterate')) {
            $converted = transliterator_transliterate('Any-Latin; Latin-ASCII', $filename);
            if (is_string($converted) && $converted !== '') {
                $transliterated = $converted;
            }
        }

        $ascii = preg_replace('/[^\x20-\x7E]/', '_', $transliterated);
        $ascii = is_string($ascii) ? $ascii : '';
        $ascii = str_replace(['/', '\\', '%', '"'], '_', $ascii);
        $ascii = trim($ascii);

        if ($ascii === '' || $ascii === '.' || $ascii === '..') {
            return 'attachment';
        }

        return $this->truncatePreservingExtension($ascii, self::MAX_FILENAME_LENGTH);
    }

    /**
     * @return array{base: string, extension: string}
     */
    private function splitNameAndExtension(string $filename): array
    {
        $lastDotPosition = mb_strrpos($filename, '.', 0, 'UTF-8');
        $length = mb_strlen($filename, 'UTF-8');

        if ($lastDotPosition === false || $lastDotPosition === 0 || $lastDotPosition === $length - 1) {
            return [
                'base' => $filename,
                'extension' => '',
            ];
        }

        return [
            'base' => mb_substr($filename, 0, $lastDotPosition, 'UTF-8'),
            'extension' => mb_substr($filename, $lastDotPosition, null, 'UTF-8'),
        ];
    }

    private function truncatePreservingExtension(string $filename, int $maxLength): string
    {
        if (mb_strlen($filename, 'UTF-8') <= $maxLength) {
            return $filename;
        }

        ['base' => $base, 'extension' => $extension] = $this->splitNameAndExtension($filename);
        $extensionLength = mb_strlen($extension, 'UTF-8');

        if ($extension === '' || $extensionLength >= $maxLength) {
            return mb_substr($filename, 0, $maxLength, 'UTF-8');
        }

        return mb_substr($base, 0, $maxLength - $extensionLength, 'UTF-8').$extension;
    }
}

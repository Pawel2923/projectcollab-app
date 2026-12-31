<?php

declare(strict_types=1);

namespace App\Service\Attachment;

final readonly class ClamAvScanner implements AttachmentScannerInterface
{
    private const int CHUNK_SIZE_BYTES = 65536;

    public function __construct(
        private string $dsn = 'tcp://clamav:3310',
        private int $timeoutSeconds = 30,
    ) {
    }

    public function scanFile(string $absolutePath): AttachmentScanResult
    {
        if (!is_file($absolutePath) || !is_readable($absolutePath)) {
            throw new AttachmentScannerException(sprintf('Attachment file "%s" is not readable.', $absolutePath));
        }

        $fileHandle = @fopen($absolutePath, 'rb');
        if ($fileHandle === false) {
            throw new AttachmentScannerException(sprintf('Failed to open attachment file "%s" for scanning.', $absolutePath));
        }

        $errorCode = 0;
        $errorMessage = '';
        $socket = @stream_socket_client(
            $this->dsn,
            $errorCode,
            $errorMessage,
            (float) $this->timeoutSeconds,
        );

        if ($socket === false) {
            fclose($fileHandle);
            throw new AttachmentScannerException(sprintf('Unable to connect to ClamAV at "%s": [%d] %s', $this->dsn, $errorCode, $errorMessage));
        }

        try {
            stream_set_timeout($socket, $this->timeoutSeconds);

            $this->writeAll($socket, "zINSTREAM\0");

            while (!feof($fileHandle)) {
                $chunk = fread($fileHandle, self::CHUNK_SIZE_BYTES);
                if ($chunk === false) {
                    throw new AttachmentScannerException(sprintf('Failed reading attachment file "%s" during ClamAV scan.', $absolutePath));
                }

                $chunkLength = strlen($chunk);
                if ($chunkLength === 0) {
                    continue;
                }

                $this->writeAll($socket, pack('N', $chunkLength).$chunk);
            }

            $this->writeAll($socket, pack('N', 0));

            $rawResponse = $this->readResponse($socket);
        } finally {
            fclose($fileHandle);
            fclose($socket);
        }

        return $this->parseResponse($rawResponse);
    }

    /**
     * @param resource $socket
     */
    private function writeAll($socket, string $payload): void
    {
        $totalLength = strlen($payload);
        $bytesWritten = 0;

        while ($bytesWritten < $totalLength) {
            $written = @fwrite($socket, substr($payload, $bytesWritten));
            if ($written === false || $written === 0) {
                $meta = stream_get_meta_data($socket);
                if ($meta['timed_out']) {
                    throw new AttachmentScannerException('Timed out while streaming attachment to ClamAV.');
                }

                throw new AttachmentScannerException('Failed to stream attachment data to ClamAV.');
            }

            $bytesWritten += $written;
        }
    }

    /**
     * @param resource $socket
     */
    private function readResponse($socket): string
    {
        $response = '';
        while (!feof($socket)) {
            $buffer = @fread($socket, 4096);
            if ($buffer === false) {
                throw new AttachmentScannerException('Failed to read scan response from ClamAV.');
            }

            if ($buffer === '') {
                $meta = stream_get_meta_data($socket);
                if ($meta['timed_out']) {
                    throw new AttachmentScannerException('Timed out waiting for ClamAV scan response.');
                }
                break;
            }

            $nulPosition = strpos($buffer, "\0");
            if ($nulPosition !== false) {
                $response .= substr($buffer, 0, $nulPosition);
                break;
            }

            $response .= $buffer;
        }

        return trim($response, " \t\n\r\0\x0B");
    }

    private function parseResponse(string $response): AttachmentScanResult
    {
        if (preg_match('/^stream:\s+OK$/i', $response) === 1) {
            return new AttachmentScanResult(AttachmentScanStatus::Clean);
        }

        if (preg_match('/^stream:\s+(.+)\s+FOUND$/i', $response, $matches) === 1) {
            return new AttachmentScanResult(AttachmentScanStatus::Infected, trim($matches[1]));
        }

        throw new AttachmentScannerException(sprintf('Unexpected ClamAV scan response: "%s".', $response));
    }
}

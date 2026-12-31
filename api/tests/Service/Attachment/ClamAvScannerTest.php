<?php

declare(strict_types=1);

namespace App\Tests\Service\Attachment;

use App\Service\Attachment\AttachmentScannerException;
use App\Service\Attachment\AttachmentScanStatus;
use App\Service\Attachment\ClamAvScanner;
use PHPUnit\Framework\TestCase;

final class ClamAvScannerTest extends TestCase
{
    private string $tempDir;

    protected function setUp(): void
    {
        $this->tempDir = sys_get_temp_dir().'/projectcollab-clamav-test-'.uniqid('', true);
        mkdir($this->tempDir, 0o750, true);
    }

    protected function tearDown(): void
    {
        $items = is_dir($this->tempDir) ? (scandir($this->tempDir) ?: []) : [];
        foreach ($items as $item) {
            if ($item !== '.' && $item !== '..') {
                @unlink($this->tempDir.'/'.$item);
            }
        }
        if (is_dir($this->tempDir)) {
            @rmdir($this->tempDir);
        }
    }

    public function testReturnsCleanResultForOkStreamResponse(): void
    {
        $filePath = $this->tempDir.'/clean.md';
        $payload = str_repeat('# Heading\nBody text\n', 5000); // > 64 KiB to test multi-chunk streaming
        file_put_contents($filePath, $payload);

        $captureFile = $this->tempDir.'/captured.bin';
        [$process, $port] = $this->startMockClamdServer("stream: OK\0", $captureFile);

        try {
            $scanner = new ClamAvScanner(sprintf('tcp://127.0.0.1:%d', $port), 5);
            $result = $scanner->scanFile($filePath);

            self::assertSame(AttachmentScanStatus::Clean, $result->status);
            self::assertTrue($result->isClean());
            self::assertFalse($result->isInfected());
            self::assertNull($result->signature);
        } finally {
            $this->stopProcess($process);
        }

        self::assertSame($payload, file_get_contents($captureFile));
    }

    public function testReturnsInfectedResultWithSignatureForFoundResponse(): void
    {
        $filePath = $this->tempDir.'/eicar.txt';
        file_put_contents($filePath, 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*');

        $captureFile = $this->tempDir.'/captured-eicar.bin';
        [$process, $port] = $this->startMockClamdServer("stream: Win.Test.EICAR_HDB-1 FOUND\0", $captureFile);

        try {
            $scanner = new ClamAvScanner(sprintf('tcp://127.0.0.1:%d', $port), 5);
            $result = $scanner->scanFile($filePath);

            self::assertSame(AttachmentScanStatus::Infected, $result->status);
            self::assertTrue($result->isInfected());
            self::assertSame('Win.Test.EICAR_HDB-1', $result->signature);
        } finally {
            $this->stopProcess($process);
        }
    }

    public function testThrowsScannerExceptionOnErrorResponse(): void
    {
        $filePath = $this->tempDir.'/sample.bin';
        file_put_contents($filePath, 'hello');

        $captureFile = $this->tempDir.'/captured-err.bin';
        [$process, $port] = $this->startMockClamdServer("stream: INSTREAM size limit exceeded. ERROR\0", $captureFile);

        try {
            $scanner = new ClamAvScanner(sprintf('tcp://127.0.0.1:%d', $port), 5);

            $this->expectException(AttachmentScannerException::class);
            $this->expectExceptionMessage('Unexpected ClamAV scan response');
            $scanner->scanFile($filePath);
        } finally {
            $this->stopProcess($process);
        }
    }

    public function testThrowsScannerExceptionWhenDaemonIsUnreachable(): void
    {
        $filePath = $this->tempDir.'/sample.bin';
        file_put_contents($filePath, 'hello');

        $scanner = new ClamAvScanner('tcp://127.0.0.1:1', 1);

        $this->expectException(AttachmentScannerException::class);
        $this->expectExceptionMessage('Unable to connect to ClamAV');
        $scanner->scanFile($filePath);
    }

    public function testThrowsScannerExceptionWhenFileDoesNotExist(): void
    {
        $scanner = new ClamAvScanner('tcp://127.0.0.1:3310', 1);

        $this->expectException(AttachmentScannerException::class);
        $this->expectExceptionMessage('is not readable');
        $scanner->scanFile($this->tempDir.'/missing.bin');
    }

    /**
     * @return array{0: resource, 1: int}
     */
    private function startMockClamdServer(string $responseToSend, string $capturePath): array
    {
        $scriptPath = $this->tempDir.'/mock-clamd-'.uniqid('', true).'.php';
        $script = <<<'PHP'
            <?php
            $response = base64_decode($argv[1], true);
            $capturePath = $argv[2];

            $server = stream_socket_server('tcp://127.0.0.1:0', $errno, $errstr);
            if ($server === false) {
                fwrite(STDERR, "Bind failed: $errstr\n");
                exit(1);
            }

            $name = stream_socket_get_name($server, false);
            $parts = explode(':', (string) $name);
            echo end($parts)."\n";
            fflush(STDOUT);

            $conn = @stream_socket_accept($server, 5);
            if ($conn === false) {
                fclose($server);
                exit(1);
            }

            stream_set_timeout($conn, 5);

            $readExact = static function ($stream, int $length): string {
                $buffer = '';
                while (strlen($buffer) < $length && !feof($stream)) {
                    $chunk = fread($stream, $length - strlen($buffer));
                    if ($chunk === false || $chunk === '') {
                        break;
                    }
                    $buffer .= $chunk;
                }
                return $buffer;
            };

            $command = $readExact($conn, 10);
            if ($command !== "zINSTREAM\0") {
                fwrite($conn, "UNKNOWN COMMAND\0");
                fclose($conn);
                fclose($server);
                exit(1);
            }

            $received = '';
            while (true) {
                $header = $readExact($conn, 4);
                if (strlen($header) < 4) {
                    break;
                }
                $unpacked = unpack('Nlen', $header);
                $len = $unpacked['len'] ?? 0;
                if ($len === 0) {
                    break;
                }
                $received .= $readExact($conn, $len);
            }

            file_put_contents($capturePath, $received);
            fwrite($conn, $response);
            fflush($conn);
            fclose($conn);
            fclose($server);
            PHP;
        file_put_contents($scriptPath, $script);

        $descriptors = [
            0 => ['pipe', 'r'],
            1 => ['pipe', 'w'],
            2 => ['pipe', 'w'],
        ];

        $process = proc_open(
            [PHP_BINARY, $scriptPath, base64_encode($responseToSend), $capturePath],
            $descriptors,
            $pipes,
        );

        self::assertIsResource($process);
        fclose($pipes[0]);

        stream_set_timeout($pipes[1], 5);
        $portLine = fgets($pipes[1]);
        fclose($pipes[1]);
        fclose($pipes[2]);

        $port = is_string($portLine) ? (int) trim($portLine) : 0;
        self::assertGreaterThan(0, $port, 'Mock clamd server did not report a listening port.');

        return [$process, $port];
    }

    /**
     * @param resource $process
     */
    private function stopProcess($process): void
    {
        $status = proc_get_status($process);
        if ($status['running']) {
            proc_terminate($process);
        }
        proc_close($process);
    }
}

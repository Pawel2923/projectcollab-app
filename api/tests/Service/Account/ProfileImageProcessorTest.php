<?php

declare(strict_types=1);

namespace App\Tests\Service\Account;

use App\Exception\InvalidProfileImageException;
use App\Service\Account\ProfileImageProcessor;
use PHPUnit\Framework\TestCase;

final class ProfileImageProcessorTest extends TestCase
{
    private ProfileImageProcessor $processor;

    protected function setUp(): void
    {
        $this->processor = new ProfileImageProcessor();
    }

    public function testProcessesSquarePngInto80x80Webp(): void
    {
        $png = $this->createPng(200, 200);

        $result = $this->processor->processBytes($png);

        $info = getimagesizefromstring($result->webpBytes);
        self::assertIsArray($info);
        self::assertSame(80, $info[0]);
        self::assertSame(80, $info[1]);
        self::assertSame('image/webp', $info['mime']);
        self::assertMatchesRegularExpression('/^[0-9a-f]{16}$/', $result->version);
    }

    public function testProcessesSquareJpegInto80x80Webp(): void
    {
        $jpeg = $this->createJpeg(160, 160);

        $result = $this->processor->processBytes($jpeg);

        $info = getimagesizefromstring($result->webpBytes);
        self::assertIsArray($info);
        self::assertSame(80, $info[0]);
        self::assertSame(80, $info[1]);
        self::assertSame('image/webp', $info['mime']);
    }

    public function testProcessesSquareWebpInto80x80Webp(): void
    {
        $webp = $this->createWebp(120, 120);

        $result = $this->processor->processBytes($webp);

        $info = getimagesizefromstring($result->webpBytes);
        self::assertIsArray($info);
        self::assertSame(80, $info[0]);
        self::assertSame(80, $info[1]);
        self::assertSame('image/webp', $info['mime']);
    }

    public function testRejectsEmptyBytes(): void
    {
        $this->expectException(InvalidProfileImageException::class);

        try {
            $this->processor->processBytes('');
        } catch (InvalidProfileImageException $e) {
            self::assertSame(InvalidProfileImageException::CODE_EMPTY_FILE, $e->errorCode);
            self::assertSame(422, $e->statusCode);
            throw $e;
        }
    }

    public function testRejectsFileLargerThan2Mb(): void
    {
        $oversized = str_repeat('a', ProfileImageProcessor::MAX_FILE_SIZE_BYTES + 1);

        try {
            $this->processor->processBytes($oversized);
            self::fail('Expected InvalidProfileImageException for oversized file.');
        } catch (InvalidProfileImageException $e) {
            self::assertSame(InvalidProfileImageException::CODE_FILE_TOO_LARGE, $e->errorCode);
            self::assertSame(413, $e->statusCode);
        }
    }

    public function testRejectsUnsupportedMimeType(): void
    {
        try {
            $this->processor->processBytes('not an image at all');
            self::fail('Expected InvalidProfileImageException for non-image content.');
        } catch (InvalidProfileImageException $e) {
            self::assertSame(InvalidProfileImageException::CODE_UNSUPPORTED_TYPE, $e->errorCode);
            self::assertSame(415, $e->statusCode);
        }
    }

    public function testRejectsNonSquareAspectRatio(): void
    {
        $png = $this->createPng(200, 100);

        try {
            $this->processor->processBytes($png);
            self::fail('Expected InvalidProfileImageException for non-square image.');
        } catch (InvalidProfileImageException $e) {
            self::assertSame(InvalidProfileImageException::CODE_INVALID_ASPECT_RATIO, $e->errorCode);
            self::assertSame(422, $e->statusCode);
        }
    }

    public function testRejectsDimensionsExceeding4096(): void
    {
        $ihdrData = pack('NNCCCCC', 4097, 4097, 8, 2, 0, 0, 0);
        $ihdrChunk = pack('N', strlen($ihdrData)) . 'IHDR' . $ihdrData . pack('N', crc32('IHDR' . $ihdrData));
        $iendChunk = pack('N', 0) . 'IEND' . pack('N', crc32('IEND'));
        $png = "\x89PNG\r\n\x1a\n" . $ihdrChunk . $iendChunk;

        try {
            $this->processor->processBytes($png);
            self::fail('Expected InvalidProfileImageException for oversized dimensions.');
        } catch (InvalidProfileImageException $e) {
            self::assertSame(InvalidProfileImageException::CODE_DIMENSIONS_TOO_LARGE, $e->errorCode);
            self::assertSame(422, $e->statusCode);
        }
    }

    public function testRejectsAnimatedPng(): void
    {
        $png = $this->createPng(100, 100);
        $actlData = pack('NN', 2, 0);
        $actlChunk = pack('N', strlen($actlData)) . 'acTL' . $actlData . pack('N', crc32('acTL' . $actlData));
        $apng = substr($png, 0, 33) . $actlChunk . substr($png, 33);

        try {
            $this->processor->processBytes($apng);
            self::fail('Expected InvalidProfileImageException for APNG.');
        } catch (InvalidProfileImageException $e) {
            self::assertSame(InvalidProfileImageException::CODE_ANIMATED_NOT_SUPPORTED, $e->errorCode);
            self::assertSame(422, $e->statusCode);
        }
    }

    public function testRejectsAnimatedWebpWithVp8xAnimationFlag(): void
    {
        $webp = $this->createWebp(100, 100);
        $vp8xPayload = chr(0x02) . str_repeat("\x00", 9);
        $vp8xChunk = 'VP8X' . pack('V', strlen($vp8xPayload)) . $vp8xPayload;
        $inner = 'WEBP' . $vp8xChunk . substr($webp, 12);
        $animatedWebp = 'RIFF' . pack('V', strlen($inner)) . $inner;

        try {
            $this->processor->processBytes($animatedWebp);
            self::fail('Expected InvalidProfileImageException for animated WebP.');
        } catch (InvalidProfileImageException $e) {
            self::assertSame(InvalidProfileImageException::CODE_ANIMATED_NOT_SUPPORTED, $e->errorCode);
            self::assertSame(422, $e->statusCode);
        }
    }

    private function createPng(int $width, int $height): string
    {
        $img = imagecreatetruecolor($width, $height);
        self::assertInstanceOf(\GdImage::class, $img);
        imagealphablending($img, false);
        imagesavealpha($img, true);
        $color = imagecolorallocatealpha($img, 20, 100, 200, 0);
        imagefilledrectangle($img, 0, 0, $width, $height, (int) $color);

        ob_start();
        imagepng($img);
        $bytes = ob_get_clean();

        self::assertIsString($bytes);
        return $bytes;
    }

    private function createJpeg(int $width, int $height): string
    {
        $img = imagecreatetruecolor($width, $height);
        self::assertInstanceOf(\GdImage::class, $img);

        ob_start();
        imagejpeg($img, null, 90);
        $bytes = ob_get_clean();

        self::assertIsString($bytes);
        return $bytes;
    }

    private function createWebp(int $width, int $height): string
    {
        $img = imagecreatetruecolor($width, $height);
        self::assertInstanceOf(\GdImage::class, $img);

        ob_start();
        imagewebp($img, null, 85);
        $bytes = ob_get_clean();

        self::assertIsString($bytes);
        return $bytes;
    }
}

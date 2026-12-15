<?php

namespace App\Tests\Security\OAuth;

use App\Security\OAuth\OAuthTokenEncryptor;
use PHPUnit\Framework\TestCase;
use RuntimeException;

final class OAuthTokenEncryptorTest extends TestCase
{
    public function testEncryptAndDecryptRoundTripProducesOriginalPlaintextWithUniqueNonces(): void
    {
        $encryptor = new OAuthTokenEncryptor('app-secret-123', 'dedicated-key-456');

        $cipherA = $encryptor->encrypt('ya29.access-token-secret');
        $cipherB = $encryptor->encrypt('ya29.access-token-secret');

        self::assertNotNull($cipherA);
        self::assertNotNull($cipherB);
        self::assertStringStartsWith('enc:v1:', $cipherA);
        self::assertNotSame($cipherA, $cipherB);
        self::assertTrue($encryptor->isEncrypted($cipherA));
        self::assertSame('ya29.access-token-secret', $encryptor->decrypt($cipherA));
        self::assertSame('ya29.access-token-secret', $encryptor->decrypt($cipherB));
    }

    public function testDecryptAllowsLegacyPlaintextTokensForBackwardCompatibility(): void
    {
        $encryptor = new OAuthTokenEncryptor('app-secret-123');

        self::assertFalse($encryptor->isEncrypted('legacy-plaintext-token'));
        self::assertSame('legacy-plaintext-token', $encryptor->decrypt('legacy-plaintext-token'));
        self::assertNull($encryptor->decrypt(null));
        self::assertNull($encryptor->encrypt(''));
    }

    public function testDecryptRejectsTamperedCiphertext(): void
    {
        $encryptor = new OAuthTokenEncryptor('app-secret-123');
        $cipher = (string) $encryptor->encrypt('sensitive-refresh-token');
        $tampered = substr($cipher, 0, -4) . 'AAAA';

        $this->expectException(RuntimeException::class);
        $encryptor->decrypt($tampered);
    }

    public function testDecryptFailsWithDifferentKey(): void
    {
        $encryptorA = new OAuthTokenEncryptor('secret-A');
        $encryptorB = new OAuthTokenEncryptor('secret-B');
        $cipher = (string) $encryptorA->encrypt('sensitive-refresh-token');

        $this->expectException(RuntimeException::class);
        $encryptorB->decrypt($cipher);
    }
}

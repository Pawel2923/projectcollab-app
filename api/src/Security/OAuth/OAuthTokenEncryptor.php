<?php

namespace App\Security\OAuth;

use RuntimeException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

final readonly class OAuthTokenEncryptor
{
    private const string PREFIX = 'enc:v1:';
    private const string HKDF_INFO = 'projectcollab-oauth-tokens-v1';

    private string $key;

    public function __construct(
        #[Autowire('%kernel.secret%')]
        string $appSecret,
        #[Autowire(env: 'default::OAUTH_TOKEN_ENCRYPTION_KEY')]
        ?string $dedicatedKey = null,
    ) {
        $material = is_string($dedicatedKey) && trim($dedicatedKey) !== ''
            ? trim($dedicatedKey)
            : $appSecret;

        if ($material === '') {
            throw new RuntimeException('OAuth token encryption key material cannot be empty.');
        }

        $this->key = hash_hkdf('sha256', $material, SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_KEYBYTES, self::HKDF_INFO);
    }

    public function encrypt(?string $plaintext): ?string
    {
        if ($plaintext === null || $plaintext === '') {
            return null;
        }

        if ($this->isEncrypted($plaintext)) {
            return $plaintext;
        }

        $nonce = random_bytes(SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES);
        $ciphertext = sodium_crypto_aead_xchacha20poly1305_ietf_encrypt(
            $plaintext,
            self::PREFIX,
            $nonce,
            $this->key,
        );

        return self::PREFIX . base64_encode($nonce . $ciphertext);
    }

    public function decrypt(?string $stored): ?string
    {
        if ($stored === null || $stored === '') {
            return null;
        }

        // Backward compatibility for legacy plaintext tokens stored prior to encryption rollout.
        if (!$this->isEncrypted($stored)) {
            return $stored;
        }

        $encoded = substr($stored, strlen(self::PREFIX));
        $decoded = base64_decode($encoded, true);

        $nonceLength = SODIUM_CRYPTO_AEAD_XCHACHA20POLY1305_IETF_NPUBBYTES;
        if ($decoded === false || strlen($decoded) <= $nonceLength) {
            throw new RuntimeException('Stored OAuth token payload is corrupted.');
        }

        $nonce = substr($decoded, 0, $nonceLength);
        $ciphertext = substr($decoded, $nonceLength);

        $plaintext = sodium_crypto_aead_xchacha20poly1305_ietf_decrypt(
            $ciphertext,
            self::PREFIX,
            $nonce,
            $this->key,
        );

        if ($plaintext === false) {
            throw new RuntimeException('Failed to decrypt stored OAuth token.');
        }

        return $plaintext;
    }

    public function isEncrypted(?string $value): bool
    {
        return is_string($value) && str_starts_with($value, self::PREFIX);
    }
}

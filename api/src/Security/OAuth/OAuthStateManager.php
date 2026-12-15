<?php

namespace App\Security\OAuth;

use App\Exception\OAuthException;
use JsonException;
use Symfony\Component\DependencyInjection\Attribute\Autowire;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Request;

final readonly class OAuthStateManager
{
    public const string COOKIE_NAME = 'oauth_state';
    public const string COOKIE_PATH = '/core-api/auth/oauth';
    public const int STATE_TTL_SECONDS = 600;

    public function __construct(
        #[Autowire('%kernel.secret%')]
        private string $secret,
        private OAuthRedirectUrlResolver $redirectUrlResolver,
        private string $cookieDomain = '',
    ) {
    }

    /**
     * @return array{state: string, cookie: Cookie}
     */
    public function issueState(
        Request $request,
        string $provider,
        ?string $redirectUrl = null,
        ?string $origin = null,
        ?int $now = null,
        string $mode = OAuthStatePayload::MODE_LOGIN,
        ?int $linkUserId = null,
    ): array {
        $currentTime = $now ?? time();
        $nonce = bin2hex(random_bytes(16));
        $expiresAt = $currentTime + self::STATE_TTL_SECONDS;
        $normalizedMode = $mode === OAuthStatePayload::MODE_LINK && $linkUserId !== null && $linkUserId > 0
            ? OAuthStatePayload::MODE_LINK
            : OAuthStatePayload::MODE_LOGIN;

        $payload = [
            'p' => $provider,
            'n' => $nonce,
            'r' => $this->redirectUrlResolver->sanitizeTargetRedirect($redirectUrl),
            'o' => $this->redirectUrlResolver->sanitizeOrigin($origin),
            'e' => $expiresAt,
            'm' => $normalizedMode,
        ];

        if ($normalizedMode === OAuthStatePayload::MODE_LINK) {
            $payload['u'] = $linkUserId;
        }

        $encodedPayload = $this->base64UrlEncode(json_encode($payload, JSON_THROW_ON_ERROR));
        $signature = $this->sign($encodedPayload);
        $stateToken = $encodedPayload . '.' . $signature;

        $cookie = Cookie::create(
            name: self::COOKIE_NAME,
            value: $nonce,
            expire: $expiresAt,
            path: self::COOKIE_PATH,
            domain: $this->resolveCookieDomain(),
            secure: $request->isSecure(),
            httpOnly: true,
            raw: false,
            sameSite: Cookie::SAMESITE_LAX,
        );

        return [
            'state' => $stateToken,
            'cookie' => $cookie,
        ];
    }

    public function validateRequestState(Request $request, string $expectedProvider, ?int $now = null): OAuthStatePayload
    {
        $rawState = $request->query->get('state');
        if (!is_string($rawState) || $rawState === '') {
            throw OAuthException::callbackFailed('Missing OAuth state parameter');
        }

        $payload = $this->decodeAndVerify($rawState);
        if ($payload === null) {
            throw OAuthException::callbackFailed('Invalid OAuth state signature');
        }

        $currentTime = $now ?? time();
        if ($payload->expiresAt < $currentTime) {
            throw OAuthException::callbackFailed('OAuth state has expired');
        }

        if ($payload->provider !== $expectedProvider) {
            throw OAuthException::callbackFailed('OAuth state provider mismatch');
        }

        $cookieNonce = $request->cookies->get(self::COOKIE_NAME);
        if (!is_string($cookieNonce) || $cookieNonce === '' || !hash_equals($payload->nonce, $cookieNonce)) {
            throw OAuthException::callbackFailed('OAuth state cookie mismatch');
        }

        return $payload;
    }

    /**
     * Verifies HMAC signature without checking cookie or expiration so error redirects
     * can safely recover the original UI origin (signin/signup) and redirectUrl.
     */
    public function peekPayload(?string $rawState): ?OAuthStatePayload
    {
        if ($rawState === null || $rawState === '') {
            return null;
        }

        return $this->decodeAndVerify($rawState);
    }

    public function createClearCookie(Request $request): Cookie
    {
        return Cookie::create(
            name: self::COOKIE_NAME,
            value: '',
            expire: 1,
            path: self::COOKIE_PATH,
            domain: $this->resolveCookieDomain(),
            secure: $request->isSecure(),
            httpOnly: true,
            raw: false,
            sameSite: Cookie::SAMESITE_LAX,
        );
    }

    private function decodeAndVerify(string $rawState): ?OAuthStatePayload
    {
        $parts = explode('.', $rawState);
        if (count($parts) !== 2) {
            return null;
        }

        [$encodedPayload, $providedSignature] = $parts;
        if ($encodedPayload === '' || $providedSignature === '') {
            return null;
        }

        $expectedSignature = $this->sign($encodedPayload);
        if (!hash_equals($expectedSignature, $providedSignature)) {
            return null;
        }

        $json = $this->base64UrlDecode($encodedPayload);
        if ($json === null) {
            return null;
        }

        try {
            $data = json_decode($json, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            return null;
        }

        if (
            !is_array($data)
            || !is_string($data['p'] ?? null)
            || !is_string($data['n'] ?? null)
            || !is_string($data['r'] ?? null)
            || !is_string($data['o'] ?? null)
            || !is_int($data['e'] ?? null)
        ) {
            return null;
        }

        $rawMode = $data['m'] ?? OAuthStatePayload::MODE_LOGIN;
        $mode = $rawMode === OAuthStatePayload::MODE_LINK
            ? OAuthStatePayload::MODE_LINK
            : OAuthStatePayload::MODE_LOGIN;
        $linkUserId = is_int($data['u'] ?? null) && $data['u'] > 0 ? $data['u'] : null;

        if ($mode === OAuthStatePayload::MODE_LINK && $linkUserId === null) {
            return null;
        }

        return new OAuthStatePayload(
            provider: $data['p'],
            nonce: $data['n'],
            redirectUrl: $this->redirectUrlResolver->sanitizeTargetRedirect($data['r']),
            origin: $this->redirectUrlResolver->sanitizeOrigin($data['o']),
            expiresAt: $data['e'],
            mode: $mode,
            linkUserId: $linkUserId,
        );
    }

    private function sign(string $encodedPayload): string
    {
        return $this->base64UrlEncode(hash_hmac('sha256', $encodedPayload, $this->secret, true));
    }

    private function base64UrlEncode(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }

    private function base64UrlDecode(string $value): ?string
    {
        $padding = strlen($value) % 4;
        if ($padding !== 0) {
            $value .= str_repeat('=', 4 - $padding);
        }

        $decoded = base64_decode(strtr($value, '-_', '+/'), true);

        return $decoded === false ? null : $decoded;
    }

    private function resolveCookieDomain(): ?string
    {
        return $this->cookieDomain !== '' ? $this->cookieDomain : null;
    }
}

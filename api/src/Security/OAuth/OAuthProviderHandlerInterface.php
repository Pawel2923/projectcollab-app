<?php

namespace App\Security\OAuth;

use Symfony\Component\HttpFoundation\RedirectResponse;

interface OAuthProviderHandlerInterface
{
    public function getProviderKey(): string;

    public function createAuthorizationRedirect(string $state, string $redirectUri, bool $includeCalendarScopes = false): RedirectResponse;

    public function exchangeAuthorizationCode(string $code, string $redirectUri, bool $includeCalendarScopes = false): OAuthExchangedIdentity;
}

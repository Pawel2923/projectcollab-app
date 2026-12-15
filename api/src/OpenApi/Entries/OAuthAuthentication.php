<?php

namespace App\OpenApi\Entries;

use ApiPlatform\OpenApi\Model;
use Symfony\Component\HttpFoundation\Response;

class OAuthAuthentication extends DocsEntry
{
    public function addDocs(): void
    {
        $providerParameter = new Model\Parameter(
            name: 'provider',
            in: 'path',
            required: true,
            schema: [
                'type' => 'string',
                'enum' => ['google', 'microsoft-entra-id'],
            ],
            description: 'OAuth provider identifier',
        );

        $paths = $this->openApi->getPaths();

        $paths->addPath(
            '/core-api/auth/oauth/{provider}',
            new Model\PathItem()->withGet(
                new Model\Operation()
                    ->withOperationId('auth_oauth_connect')
                    ->withTags(['Authentication'])
                    ->withSummary('Initiate OAuth 2.0 Sign-In')
                    ->withDescription('Issues a stateless CSRF state cookie and redirects the browser to the OAuth provider authorization page.')
                    ->withSecurity()
                    ->withParameters([
                        $providerParameter,
                        new Model\Parameter(
                            name: 'redirectUrl',
                            in: 'query',
                            required: false,
                            schema: ['type' => 'string'],
                            description: 'Optional relative SPA path to redirect to after successful authentication.',
                        ),
                        new Model\Parameter(
                            name: 'origin',
                            in: 'query',
                            required: false,
                            schema: [
                                'type' => 'string',
                                'enum' => ['signin', 'signup'],
                            ],
                            description: 'Originating SPA auth route used for error redirects.',
                        ),
                    ])
                    ->withResponses([
                        Response::HTTP_FOUND => [
                            'description' => 'Redirect to the OAuth provider authorization endpoint (or back to SPA with ?error=... when unconfigured).',
                        ],
                    ]),
            ),
        );

        $paths->addPath(
            '/core-api/auth/oauth/{provider}/callback',
            new Model\PathItem()->withGet(
                new Model\Operation()
                    ->withOperationId('auth_oauth_callback')
                    ->withTags(['Authentication'])
                    ->withSummary('OAuth 2.0 Authorization Callback')
                    ->withDescription('Validates CSRF state, exchanges the authorization code for provider tokens, sets HTTP-Only JWT, refresh, and Mercure cookies, and redirects to the SPA.')
                    ->withSecurity()
                    ->withParameters([
                        $providerParameter,
                        new Model\Parameter(
                            name: 'code',
                            in: 'query',
                            required: false,
                            schema: ['type' => 'string'],
                            description: 'Authorization code returned by the OAuth provider.',
                        ),
                        new Model\Parameter(
                            name: 'state',
                            in: 'query',
                            required: false,
                            schema: ['type' => 'string'],
                            description: 'Signed CSRF state token echoed back by the OAuth provider.',
                        ),
                        new Model\Parameter(
                            name: 'error',
                            in: 'query',
                            required: false,
                            schema: ['type' => 'string'],
                            description: 'Optional OAuth error code returned by the provider (e.g. access_denied).',
                        ),
                    ])
                    ->withResponses([
                        Response::HTTP_FOUND => [
                            'description' => 'Redirect to the SPA destination with HTTP-Only auth cookies set on success, or to /signin?error=... on failure.',
                        ],
                    ]),
            ),
        );
    }
}

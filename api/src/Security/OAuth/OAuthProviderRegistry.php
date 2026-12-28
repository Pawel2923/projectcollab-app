<?php

namespace App\Security\OAuth;

use App\Exception\OAuthException;
use Symfony\Component\DependencyInjection\Attribute\AutowireIterator;

final readonly class OAuthProviderRegistry
{
    /** @var array<string, OAuthProviderHandlerInterface> */
    private array $handlers;

    /**
     * @param iterable<OAuthProviderHandlerInterface> $handlers
     */
    public function __construct(
        #[AutowireIterator('app.oauth_provider_handler')]
        iterable $handlers,
    ) {
        $indexed = [];
        foreach ($handlers as $handler) {
            $indexed[$handler->getProviderKey()] = $handler;
        }

        $this->handlers = $indexed;
    }

    public function get(string $provider): OAuthProviderHandlerInterface
    {
        if (!isset($this->handlers[$provider])) {
            throw OAuthException::configuration(sprintf('Unsupported OAuth provider "%s"', $provider));
        }

        return $this->handlers[$provider];
    }

    /**
     * @return list<string>
     */
    public function getSupportedProviders(): array
    {
        return array_keys($this->handlers);
    }
}

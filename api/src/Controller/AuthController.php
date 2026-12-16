<?php

namespace App\Controller;

use App\Exception\OAuthException;
use App\Security\OAuth\OAuthProviderRegistry;
use App\Security\OAuth\OAuthRedirectUrlResolver;
use App\Security\OAuth\OAuthStateManager;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;
use Throwable;

#[Route('/core-api')]
class AuthController extends AbstractController
{
    public function __construct(
        private readonly OAuthProviderRegistry $providerRegistry,
        private readonly OAuthStateManager $stateManager,
        private readonly OAuthRedirectUrlResolver $redirectUrlResolver,
        private readonly LoggerInterface $logger,
    ) {
    }

    #[Route('/auth/oauth/{provider}', name: 'auth_oauth_connect', methods: ['GET'])]
    public function connect(string $provider, Request $request): Response
    {
        $redirectUrl = $request->query->get('redirectUrl');
        if (!is_string($redirectUrl) || $redirectUrl === '') {
            $redirectUrl = $request->query->get('redirect');
        }
        $redirectUrl = is_string($redirectUrl) ? $redirectUrl : null;

        $origin = $request->query->get('origin');
        $origin = is_string($origin) ? $origin : null;

        try {
            $handler = $this->providerRegistry->get($provider);
            $callbackUrl = $this->redirectUrlResolver->getCallbackUrl($provider);
            $issued = $this->stateManager->issueState($request, $provider, $redirectUrl, $origin);

            $response = $handler->createAuthorizationRedirect($issued['state'], $callbackUrl);
            $response->headers->setCookie($issued['cookie']);

            return $response;
        } catch (OAuthException $exception) {
            $this->logger->warning('OAuth authorization initiation failed', [
                'provider' => $provider,
                'error_code' => $exception->getErrorCode(),
                'message' => $exception->getMessage(),
            ]);

            return new RedirectResponse(
                $this->redirectUrlResolver->buildFrontendErrorUrl($exception->getErrorCode(), $origin, $redirectUrl),
            );
        } catch (Throwable $exception) {
            $this->logger->error('Unexpected error while initiating OAuth authorization', [
                'provider' => $provider,
                'message' => $exception->getMessage(),
            ]);

            return new RedirectResponse(
                $this->redirectUrlResolver->buildFrontendErrorUrl(OAuthException::ERROR_CALLBACK, $origin, $redirectUrl),
            );
        }
    }

    #[Route('/auth/oauth/{provider}/callback', name: 'auth_oauth_callback', methods: ['GET'])]
    public function callback(string $provider, Request $request): Response
    {
        // Intercepted by App\Security\OAuthAuthenticator; fallback redirects cleanly to SPA.
        $response = new RedirectResponse(
            $this->redirectUrlResolver->buildFrontendErrorUrl(OAuthException::ERROR_CALLBACK),
        );
        $response->headers->setCookie($this->stateManager->createClearCookie($request));

        return $response;
    }
}

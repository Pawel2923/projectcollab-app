<?php

namespace App\Controller;

use App\Entity\User;
use App\Entity\UserOAuth;
use App\Exception\OAuthException;
use App\Repository\UserOAuthRepository;
use App\Security\OAuth\OAuthProviderRegistry;
use App\Security\OAuth\OAuthRedirectUrlResolver;
use App\Security\OAuth\OAuthStateManager;
use App\Security\OAuth\OAuthStatePayload;
use App\Service\Calendar\CalendarSyncOrchestrator;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Mercure\HubInterface;
use Symfony\Component\Mercure\Update;
use Symfony\Component\Routing\Attribute\Route;
use Throwable;

#[Route('/core-api/calendar')]
class CalendarOAuthController extends AbstractController
{
    public function __construct(
        private readonly OAuthProviderRegistry $providerRegistry,
        private readonly OAuthStateManager $stateManager,
        private readonly OAuthRedirectUrlResolver $redirectUrlResolver,
        private readonly UserOAuthRepository $userOAuthRepository,
        private readonly EntityManagerInterface $entityManager,
        private readonly CalendarSyncOrchestrator $orchestrator,
        private readonly HubInterface $hub,
        private readonly LoggerInterface $logger,
    ) {
    }

    #[Route('/oauth/{provider}/connect', name: 'calendar_oauth_connect', methods: ['GET'])]
    public function connect(string $provider, Request $request): Response
    {
        $user = $this->getUser();
        if (!$user instanceof User || $user->getId() === null) {
            return new JsonResponse(['detail' => 'Authentication required.'], Response::HTTP_UNAUTHORIZED);
        }

        $redirectUrl = $request->query->get('redirectUrl');
        if (!is_string($redirectUrl) || $redirectUrl === '') {
            $redirectUrl = $request->query->get('redirect');
        }
        $redirectUrl = is_string($redirectUrl) ? $redirectUrl : null;

        try {
            $handler = $this->providerRegistry->get($provider);
            $callbackUrl = $this->redirectUrlResolver->getCallbackUrl($provider);
            $issued = $this->stateManager->issueState(
                request: $request,
                provider: $provider,
                redirectUrl: $redirectUrl,
                origin: 'signin',
                mode: OAuthStatePayload::MODE_LINK,
                linkUserId: $user->getId(),
            );

            $response = $handler->createAuthorizationRedirect($issued['state'], $callbackUrl, includeCalendarScopes: true);
            $response->headers->setCookie($issued['cookie']);

            return $response;
        } catch (OAuthException $exception) {
            $this->logger->warning('CalendarOAuthController: Calendar OAuth connect initiation failed', [
                'provider' => $provider,
                'userId' => $user->getId(),
                'error_code' => $exception->getErrorCode(),
                'message' => $exception->getMessage(),
            ]);

            return new RedirectResponse(
                $this->redirectUrlResolver->buildFrontendCalendarCallbackUrl(
                    $redirectUrl,
                    errorCode: $exception->getErrorCode(),
                ),
            );
        } catch (Throwable $exception) {
            $this->logger->error('CalendarOAuthController: Unexpected error initiating calendar OAuth connect', [
                'provider' => $provider,
                'userId' => $user->getId(),
                'message' => $exception->getMessage(),
            ]);

            return new RedirectResponse(
                $this->redirectUrlResolver->buildFrontendCalendarCallbackUrl(
                    $redirectUrl,
                    errorCode: OAuthException::ERROR_CALLBACK,
                ),
            );
        }
    }

    #[Route('/connections/{provider}', name: 'calendar_oauth_disconnect', methods: ['DELETE'])]
    public function disconnect(string $provider, Request $request): Response
    {
        $user = $this->getUser();
        if (!$user instanceof User || $user->getId() === null) {
            return new JsonResponse(['detail' => 'Authentication required.'], Response::HTTP_UNAUTHORIZED);
        }

        if (!in_array($provider, CalendarSyncOrchestrator::SUPPORTED_PROVIDERS, true)) {
            return new JsonResponse(['detail' => 'Unsupported calendar provider.'], Response::HTTP_BAD_REQUEST);
        }

        $userOAuth = $this->userOAuthRepository->findOneBy([
            'user' => $user,
            'provider' => $provider,
        ]);

        if (!$userOAuth instanceof UserOAuth) {
            return new Response(null, Response::HTTP_NO_CONTENT);
        }

        $removeRemoteEvents = filter_var(
            $request->query->get('removeRemoteEvents', 'false'),
            FILTER_VALIDATE_BOOLEAN,
        );

        if ($removeRemoteEvents) {
            $this->orchestrator->removeAllRemoteEventsForConnection($userOAuth);
        }

        $this->entityManager->remove($userOAuth);
        $this->entityManager->flush();

        $this->publishDisconnectMercure($user, $provider);

        return new Response(null, Response::HTTP_NO_CONTENT);
    }

    private function publishDisconnectMercure(User $user, string $provider): void
    {
        if ($user->getId() === null) {
            return;
        }

        try {
            $this->hub->publish(new Update(
                "/users/{$user->getId()}/calendar-sync",
                json_encode(['status' => 'disconnected', 'provider' => $provider], JSON_THROW_ON_ERROR),
                true,
            ));
            $this->hub->publish(new Update(
                "/users/{$user->getId()}/oauth",
                json_encode(['status' => 'updated', 'provider' => $provider], JSON_THROW_ON_ERROR),
                true,
            ));
        } catch (Throwable $exception) {
            $this->logger->warning('CalendarOAuthController: Failed publishing Mercure disconnect update', [
                'userId' => $user->getId(),
                'provider' => $provider,
                'error' => $exception->getMessage(),
            ]);
        }
    }
}

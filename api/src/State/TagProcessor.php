<?php

namespace App\State;

use ApiPlatform\Doctrine\Common\State\PersistProcessor;
use ApiPlatform\Metadata\Operation;
use ApiPlatform\State\ProcessorInterface;
use App\Entity\Issue;
use App\Entity\IssueTag;
use App\Entity\Project;
use App\Entity\Tag;
use App\Exception\IncorrectProcessorDataException;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\UnprocessableEntityHttpException;

readonly class TagProcessor implements ProcessorInterface
{
    public function __construct(
        private PersistProcessor       $processor,
        private EntityManagerInterface $entityManager,
        private LoggerInterface        $logger,
        private Security               $security,
    ) {
    }

    /** @param Tag|object $data */
    public function process(mixed $data, Operation $operation, array $uriVariables = [], array $context = []): Tag
    {
        if (!$data instanceof Tag) {
            throw new IncorrectProcessorDataException('Data must be an instance of Tag');
        }

        if ($data->getId() !== null) {
            $this->assertCanEditExistingTag($data);
        } else {
            $this->prepareAndAuthorizeNewTag($data);
        }

        $this->setDefaultColors($data);

        return $this->processor->process($data, $operation, $uriVariables, $context);
    }

    private function prepareAndAuthorizeNewTag(Tag $tag): void
    {
        $issue = $tag->getIssue();
        $project = $tag->getProject();

        if ($issue !== null) {
            $issueProject = $issue->getProject();
            if (!$issueProject instanceof Project) {
                throw new UnprocessableEntityHttpException('Issue must belong to a project.');
            }

            if ($project !== null && $project->getId() !== $issueProject->getId()) {
                throw new UnprocessableEntityHttpException('Tag project must match the linked issue project.');
            }

            if (!$this->security->isGranted('ISSUE_EDIT', $issue)) {
                throw new AccessDeniedHttpException('You do not have permission to tag this issue.');
            }

            $tag->setProject($issueProject);
            $this->linkTagToIssue($tag, $issue);

            return;
        }

        if (!$project instanceof Project) {
            throw new IncorrectProcessorDataException('Project or issue is required');
        }

        if (!$this->security->isGranted('PROJECT_EDIT', $project)) {
            throw new AccessDeniedHttpException('You do not have permission to create tags in this project.');
        }
    }

    private function assertCanEditExistingTag(Tag $tag): void
    {
        if ($this->security->isGranted('ROLE_ADMIN')) {
            return;
        }

        $project = $tag->getProject();
        if ($project instanceof Project && $this->security->isGranted('PROJECT_EDIT', $project)) {
            return;
        }

        throw new AccessDeniedHttpException('You do not have permission to modify this tag.');
    }

    private function linkTagToIssue(Tag $tag, Issue $issue): void
    {
        $this->logger->debug("[TagProcessor]: Linking tag {$tag->getTitle()} to issue {$issue->getId()}", [
            'tag' => $tag,
            'issue' => $issue,
        ]);

        $issueTag = new IssueTag();
        $issueTag->setIssue($issue);
        $issueTag->setTag($tag);

        $tag->addIssueTag($issueTag);

        $this->entityManager->persist($issueTag);
    }

    private function setDefaultColors(Tag $tag): void
    {
        if (!empty($tag->getBackgroundColor())) {
            return;
        }

        $this->logger->debug("[TagProcessor]: Setting default colors for tag {$tag->getId()}", [
            'tag' => $tag,
        ]);

        $tag->setBackgroundColor('#E0E0E0');
        $tag->setTextColor('#000000');
    }
}

<?php

declare(strict_types=1);

namespace App\OpenApi\Entries;

use ApiPlatform\OpenApi\Model\Operation;
use ApiPlatform\OpenApi\Model\Parameter;
use ApiPlatform\OpenApi\Model\PathItem;
use ApiPlatform\OpenApi\OpenApi;
use ArrayObject;

final readonly class DateTimeExamples
{
    public const string EXAMPLE_UTC_ISO = '2026-11-30T14:00:00Z';

    private const string DATE_FILTER_PARAM_PATTERN = '/\[(after|before|strictly_after|strictly_before)\]$/';

    public function __construct(
        private OpenApi $openApi,
    ) {
    }

    public function addDocs(): void
    {
        $this->addExamplesToComponentSchemas();
        $this->addExamplesToDateFilterParameters();
    }

    private function addExamplesToComponentSchemas(): void
    {
        $schemas = $this->openApi->getComponents()->getSchemas();
        if ($schemas === null) {
            return;
        }

        foreach ($schemas as $schemaName => $schema) {
            $updated = $this->applyExamplesRecursively($schema);
            if ($updated !== null) {
                $schemas[$schemaName] = $updated;
            }
        }
    }

    private function addExamplesToDateFilterParameters(): void
    {
        $paths = $this->openApi->getPaths();

        foreach ($paths->getPaths() as $path => $pathItem) {
            if (!$pathItem instanceof PathItem) {
                continue;
            }

            $getOperation = $pathItem->getGet();
            if (!$getOperation instanceof Operation) {
                continue;
            }

            $parameters = $getOperation->getParameters();
            if (!$parameters) {
                continue;
            }

            $updatedParameters = [];
            $modified = false;

            foreach ($parameters as $parameter) {
                if ($parameter instanceof Parameter && preg_match(self::DATE_FILTER_PARAM_PATTERN, $parameter->getName()) === 1) {
                    $schema = $parameter->getSchema() ?? [];
                    $schema['type'] = 'string';
                    $schema['format'] = 'date-time';
                    $schema['example'] = self::EXAMPLE_UTC_ISO;

                    $updatedParameters[] = $parameter
                        ->withSchema($schema)
                        ->withExample(self::EXAMPLE_UTC_ISO);
                    $modified = true;
                } else {
                    $updatedParameters[] = $parameter;
                }
            }

            if ($modified) {
                $paths->addPath($path, $pathItem->withGet($getOperation->withParameters($updatedParameters)));
            }
        }
    }

    private function applyExamplesRecursively(mixed $node): mixed
    {
        if (!($node instanceof ArrayObject) && !\is_array($node)) {
            return null;
        }

        $modified = false;

        if (($node['format'] ?? null) === 'date-time' && !isset($node['example'])) {
            $node['example'] = self::EXAMPLE_UTC_ISO;
            $modified = true;
        }

        if (isset($node['properties']) && ($node['properties'] instanceof ArrayObject || \is_array($node['properties']))) {
            $properties = $node['properties'];
            $propsModified = false;

            foreach ($properties as $propertyName => $propertySchema) {
                $updatedProp = $this->applyExamplesRecursively($propertySchema);
                if ($updatedProp !== null) {
                    $properties[$propertyName] = $updatedProp;
                    $propsModified = true;
                }
            }

            if ($propsModified) {
                $node['properties'] = $properties;
                $modified = true;
            }
        }

        foreach (['allOf', 'anyOf', 'oneOf'] as $compositeKey) {
            if (!isset($node[$compositeKey]) || (!($node[$compositeKey] instanceof ArrayObject) && !\is_array($node[$compositeKey]))) {
                continue;
            }

            $branches = $node[$compositeKey];
            $branchesModified = false;

            foreach ($branches as $index => $branch) {
                $updatedBranch = $this->applyExamplesRecursively($branch);
                if ($updatedBranch !== null) {
                    $branches[$index] = $updatedBranch;
                    $branchesModified = true;
                }
            }

            if ($branchesModified) {
                $node[$compositeKey] = $branches;
                $modified = true;
            }
        }

        if (isset($node['items'])) {
            $updatedItems = $this->applyExamplesRecursively($node['items']);
            if ($updatedItems !== null) {
                $node['items'] = $updatedItems;
                $modified = true;
            }
        }

        return $modified ? $node : null;
    }
}

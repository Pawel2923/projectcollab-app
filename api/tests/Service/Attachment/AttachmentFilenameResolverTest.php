<?php

declare(strict_types=1);

namespace App\Tests\Service\Attachment;

use App\Service\Attachment\AttachmentFilenameResolver;
use PHPUnit\Framework\TestCase;

final class AttachmentFilenameResolverTest extends TestCase
{
    private AttachmentFilenameResolver $resolver;

    protected function setUp(): void
    {
        $this->resolver = new AttachmentFilenameResolver();
    }

    public function testPreservesOriginalNameAndExtensionsWithoutRewriting(): void
    {
        self::assertSame('README.md', $this->resolver->sanitize('README.md'));
        self::assertSame('application.log', $this->resolver->sanitize('application.log'));
        self::assertSame('release.dockerbuild', $this->resolver->sanitize('release.dockerbuild'));
        self::assertSame('brand-logo.ai', $this->resolver->sanitize('brand-logo.ai'));
        self::assertSame('Makefile', $this->resolver->sanitize('Makefile'));
        self::assertSame('.env', $this->resolver->sanitize('.env'));
        self::assertSame('.env.local', $this->resolver->sanitize('.env.local'));
        self::assertSame('załącznik końcowy.pdf', $this->resolver->sanitize('załącznik końcowy.pdf'));
    }

    public function testStripsDirectoryTraversalAndControlCharacters(): void
    {
        self::assertSame('passwd', $this->resolver->sanitize('../../etc/passwd'));
        self::assertSame('report.pdf', $this->resolver->sanitize('C:\\Users\\Alice\\report.pdf'));
        self::assertSame('clean.txt', $this->resolver->sanitize("  cl\x00ea\x1Fn.txt\r\n"));
        self::assertSame('attachment', $this->resolver->sanitize('   '));
        self::assertSame('attachment', $this->resolver->sanitize('..'));
        self::assertSame('attachment', $this->resolver->sanitize('.'));
    }

    public function testTruncatesLongFilenamesWhilePreservingExtension(): void
    {
        $longName = str_repeat('a', 300).'.dockerbuild';
        $sanitized = $this->resolver->sanitize($longName);

        self::assertSame(AttachmentFilenameResolver::MAX_FILENAME_LENGTH, mb_strlen($sanitized, 'UTF-8'));
        self::assertStringEndsWith('.dockerbuild', $sanitized);
    }

    public function testAddsIncrementingCounterToDuplicateNames(): void
    {
        self::assertSame('test.png', $this->resolver->resolveUniqueName('test.png', []));
        self::assertSame('test (2).png', $this->resolver->resolveUniqueName('test.png', ['test.png']));
        self::assertSame(
            'test (3).png',
            $this->resolver->resolveUniqueName('test.png', ['test.png', 'test (2).png']),
        );
        self::assertSame(
            'test (2).png',
            $this->resolver->resolveUniqueName('test.png', ['test.png', 'test (3).png']),
        );
    }

    public function testDetectsDuplicatesCaseInsensitively(): void
    {
        self::assertSame(
            'Report (2).PDF',
            $this->resolver->resolveUniqueName('Report.PDF', ['report.pdf']),
        );
    }

    public function testHandlesDuplicatesForExtensionlessFilesDotfilesAndCustomExtensions(): void
    {
        self::assertSame('Makefile (2)', $this->resolver->resolveUniqueName('Makefile', ['Makefile']));
        self::assertSame('.env (2)', $this->resolver->resolveUniqueName('.env', ['.env']));
        self::assertSame('.env (2).local', $this->resolver->resolveUniqueName('.env.local', ['.env.local']));
        self::assertSame(
            'image (2).dockerbuild',
            $this->resolver->resolveUniqueName('image.dockerbuild', ['image.dockerbuild']),
        );
        self::assertSame(
            'logo (2).ai',
            $this->resolver->resolveUniqueName('logo.ai', ['logo.ai']),
        );
    }

    public function testKeepsDuplicateNameWithinMaxLengthLimit(): void
    {
        $maxBase = str_repeat('x', AttachmentFilenameResolver::MAX_FILENAME_LENGTH - 4);
        $original = $maxBase.'.png';

        $duplicate = $this->resolver->resolveUniqueName($original, [$original]);

        self::assertLessThanOrEqual(AttachmentFilenameResolver::MAX_FILENAME_LENGTH, mb_strlen($duplicate, 'UTF-8'));
        self::assertStringEndsWith(' (2).png', $duplicate);
    }

    public function testBuildsAsciiSafeFallbackForContentDisposition(): void
    {
        $fallback = $this->resolver->buildAsciiFallback('załącznik 100% (2).pdf');

        self::assertMatchesRegularExpression('/^[\x20-\x7E]+$/', $fallback);
        self::assertStringNotContainsString('%', $fallback);
        self::assertStringNotContainsString('/', $fallback);
        self::assertStringNotContainsString('\\', $fallback);
        self::assertStringEndsWith('.pdf', $fallback);
    }
}

<?php

namespace App\Tests\Service\Organization;

use App\Service\Organization\InvitationCodeGenerator;
use PHPUnit\Framework\TestCase;

final class InvitationCodeGeneratorTest extends TestCase
{
    public function testGenerateProducesValidHighEntropyCodeWithoutAmbiguousCharacters(): void
    {
        $generator = new InvitationCodeGenerator();

        $seen = [];
        for ($i = 0; $i < 25; ++$i) {
            $code = $generator->generate();
            $this->assertSame(InvitationCodeGenerator::CODE_LENGTH, strlen($code));
            $this->assertMatchesRegularExpression('/^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{12}$/', $code);
            $this->assertStringNotContainsString('0', $code);
            $this->assertStringNotContainsString('O', $code);
            $this->assertStringNotContainsString('1', $code);
            $this->assertStringNotContainsString('I', $code);
            $this->assertStringNotContainsString('L', $code);
            $seen[$code] = true;
        }

        $this->assertCount(25, $seen);
    }

    public function testNormalizeHandlesHyphensWhitespaceLowercaseAndFullInviteUrls(): void
    {
        $generator = new InvitationCodeGenerator();

        $this->assertSame('K7M4P9Q2R8W3', $generator->normalize('  k7m4-p9q2-r8w3  '));
        $this->assertSame(
            'K7M4P9Q2R8W3',
            $generator->normalize('https://localhost/spa/organizations/join/k7m4-p9q2-r8w3')
        );
        $this->assertSame(
            'K7M4P9Q2R8W3',
            $generator->normalize('https://localhost/spa/organizations/join?code=k7m4-p9q2-r8w3')
        );
        $this->assertSame('', $generator->normalize('   '));
    }
}

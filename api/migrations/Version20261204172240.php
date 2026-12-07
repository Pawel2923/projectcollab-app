<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261204172240 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add structured system_type and system_payload metadata to message and backfill existing system messages';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE message ADD system_type VARCHAR(64) DEFAULT NULL');
        $this->addSql('ALTER TABLE message ADD system_payload JSON DEFAULT NULL');
        $this->addSql(<<<'SQL'
            UPDATE message
            SET system_type = 'member_joined',
                system_payload = json_build_object('username', substring(content FROM '^@(.+) dołączył\(a\) do czatu$'))
            WHERE system_type IS NULL
              AND content ~ '^@.+ dołączył\(a\) do czatu$'
        SQL);
        $this->addSql(<<<'SQL'
            UPDATE message
            SET system_type = 'member_removed',
                system_payload = json_build_object('username', substring(content FROM '^@(.+) został\(a\) usunięty\(a\) z czatu$'))
            WHERE system_type IS NULL
              AND content ~ '^@.+ został\(a\) usunięty\(a\) z czatu$'
        SQL);
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE message DROP system_type');
        $this->addSql('ALTER TABLE message DROP system_payload');
    }
}

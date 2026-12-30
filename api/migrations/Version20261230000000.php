<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261230000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add original_name and pending_scan columns to attachment table with per-issue unique original_name constraint';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE attachment ADD original_name VARCHAR(255) DEFAULT NULL');
        $this->addSql("UPDATE attachment SET original_name = LEFT(regexp_replace(path, '^.*/', ''), 255) WHERE original_name IS NULL");
        $this->addSql('ALTER TABLE attachment ALTER COLUMN original_name SET NOT NULL');
        $this->addSql('CREATE UNIQUE INDEX uniq_attachment_issue_original_name ON attachment (issue_id, original_name)');

        $this->addSql('ALTER TABLE attachment ADD pending_scan BOOLEAN DEFAULT false NOT NULL');
        $this->addSql('ALTER TABLE attachment ALTER COLUMN pending_scan SET DEFAULT true');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP INDEX uniq_attachment_issue_original_name');
        $this->addSql('ALTER TABLE attachment DROP original_name');
        $this->addSql('ALTER TABLE attachment DROP pending_scan');
    }
}

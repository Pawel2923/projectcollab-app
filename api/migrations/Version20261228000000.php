<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261228000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Scope Tag entity per Project with composite uniqueness and harden IssueTag constraints';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE tag ADD project_id INT DEFAULT NULL');

        // Backfill project_id from the earliest linked issue for each existing tag
        $this->addSql(<<<'SQL'
            UPDATE tag t
            SET project_id = sub.project_id
            FROM (
                SELECT DISTINCT ON (it.tag_id) it.tag_id, i.project_id
                FROM issue_tag it
                INNER JOIN issue i ON i.id = it.issue_id
                WHERE it.tag_id IS NOT NULL AND i.project_id IS NOT NULL
                ORDER BY it.tag_id, it.id ASC
            ) sub
            WHERE t.id = sub.tag_id
        SQL);

        // Remove any orphaned issue_tag rows referencing nulls, unowned tags, or cross-project tags
        $this->addSql('DELETE FROM issue_tag WHERE issue_id IS NULL OR tag_id IS NULL');
        $this->addSql(<<<'SQL'
            DELETE FROM issue_tag it
            USING tag t, issue i
            WHERE it.tag_id = t.id
              AND it.issue_id = i.id
              AND (t.project_id IS NULL OR t.project_id <> i.project_id)
        SQL);

        // Deduplicate issue_tag pairs before adding unique constraint
        $this->addSql(<<<'SQL'
            DELETE FROM issue_tag a
            USING issue_tag b
            WHERE a.id > b.id
              AND a.issue_id = b.issue_id
              AND a.tag_id = b.tag_id
        SQL);

        // Remove orphaned tags not linked to any project
        $this->addSql('DELETE FROM tag WHERE project_id IS NULL');

        // Deduplicate any (project_id, title) conflicts if present
        $this->addSql(<<<'SQL'
            DELETE FROM tag a
            USING tag b
            WHERE a.id > b.id
              AND a.project_id = b.project_id
              AND a.title = b.title
        SQL);

        $this->addSql('ALTER TABLE tag ALTER project_id SET NOT NULL');
        $this->addSql('CREATE INDEX IDX_389B783166D1F9C ON tag (project_id)');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_TAG_PROJECT_TITLE ON tag (project_id, title)');
        $this->addSql('ALTER TABLE tag ADD CONSTRAINT FK_389B783166D1F9C FOREIGN KEY (project_id) REFERENCES project (id) ON DELETE CASCADE NOT DEFERRABLE');

        $this->addSql('ALTER TABLE issue_tag DROP CONSTRAINT FK_8C0D6ABE5E7AA58C');
        $this->addSql('ALTER TABLE issue_tag DROP CONSTRAINT FK_8C0D6ABEBAD26311');
        $this->addSql('ALTER TABLE issue_tag ALTER issue_id SET NOT NULL');
        $this->addSql('ALTER TABLE issue_tag ALTER tag_id SET NOT NULL');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_ISSUE_TAG ON issue_tag (issue_id, tag_id)');
        $this->addSql('ALTER TABLE issue_tag ADD CONSTRAINT FK_8C0D6ABE5E7AA58C FOREIGN KEY (issue_id) REFERENCES issue (id) ON DELETE CASCADE NOT DEFERRABLE');
        $this->addSql('ALTER TABLE issue_tag ADD CONSTRAINT FK_8C0D6ABEBAD26311 FOREIGN KEY (tag_id) REFERENCES tag (id) ON DELETE CASCADE NOT DEFERRABLE');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE issue_tag DROP CONSTRAINT FK_8C0D6ABE5E7AA58C');
        $this->addSql('ALTER TABLE issue_tag DROP CONSTRAINT FK_8C0D6ABEBAD26311');
        $this->addSql('DROP INDEX UNIQ_ISSUE_TAG');
        $this->addSql('ALTER TABLE issue_tag ALTER issue_id DROP NOT NULL');
        $this->addSql('ALTER TABLE issue_tag ALTER tag_id DROP NOT NULL');
        $this->addSql('ALTER TABLE issue_tag ADD CONSTRAINT FK_8C0D6ABE5E7AA58C FOREIGN KEY (issue_id) REFERENCES issue (id) NOT DEFERRABLE');
        $this->addSql('ALTER TABLE issue_tag ADD CONSTRAINT FK_8C0D6ABEBAD26311 FOREIGN KEY (tag_id) REFERENCES tag (id) NOT DEFERRABLE');

        $this->addSql('ALTER TABLE tag DROP CONSTRAINT FK_389B783166D1F9C');
        $this->addSql('DROP INDEX UNIQ_TAG_PROJECT_TITLE');
        $this->addSql('DROP INDEX IDX_389B783166D1F9C');
        $this->addSql('ALTER TABLE tag DROP project_id');
    }
}

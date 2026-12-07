<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Auto-generated Migration: Please modify to your needs!
 */
final class Version20261204141858 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Allow message sender to be set null on chat member removal while preserving sender_user_id';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE message DROP CONSTRAINT fk_b6bd307ff624b39d');
        $this->addSql('ALTER TABLE message ADD sender_user_id INT DEFAULT NULL');
        $this->addSql('ALTER TABLE message ALTER sender_id DROP NOT NULL');
        $this->addSql('UPDATE message m SET sender_user_id = cm.member_id FROM chat_member cm WHERE m.sender_id = cm.id AND m.sender_user_id IS NULL');
        $this->addSql('ALTER TABLE message ADD CONSTRAINT FK_B6BD307FF624B39D FOREIGN KEY (sender_id) REFERENCES chat_member (id) ON DELETE SET NULL NOT DEFERRABLE');
        $this->addSql('ALTER TABLE message ADD CONSTRAINT FK_B6BD307F2A98155E FOREIGN KEY (sender_user_id) REFERENCES "user" (id) ON DELETE SET NULL NOT DEFERRABLE');
        $this->addSql('CREATE INDEX IDX_B6BD307F2A98155E ON message (sender_user_id)');
    }

    public function down(Schema $schema): void
    {
        // this down() migration is auto-generated, please modify it to your needs
        $this->addSql('ALTER TABLE message DROP CONSTRAINT FK_B6BD307FF624B39D');
        $this->addSql('ALTER TABLE message DROP CONSTRAINT FK_B6BD307F2A98155E');
        $this->addSql('DROP INDEX IDX_B6BD307F2A98155E');
        $this->addSql('ALTER TABLE message DROP sender_user_id');
        $this->addSql('ALTER TABLE message ALTER sender_id SET NOT NULL');
        $this->addSql('ALTER TABLE message ADD CONSTRAINT fk_b6bd307ff624b39d FOREIGN KEY (sender_id) REFERENCES chat_member (id) NOT DEFERRABLE INITIALLY IMMEDIATE');
    }
}

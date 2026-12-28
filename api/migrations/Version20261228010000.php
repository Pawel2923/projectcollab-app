<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261228010000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add has_password flag to user table to distinguish password-enabled accounts from OAuth-only accounts';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE "user" ADD has_password BOOLEAN DEFAULT true NOT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE "user" DROP has_password');
    }
}

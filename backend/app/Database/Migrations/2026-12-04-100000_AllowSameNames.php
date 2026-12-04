<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Two teams (or two units) may share a name: each one is told apart by its number and its base or zone.
 * The unique indexes on the names are replaced by ordinary indexes, so that searches stay fast.
 */
class AllowSameNames extends Migration
{
    private array $tables = ['field_teams', 'exploitation_units'];

    public function up()
    {
        foreach ($this->tables as $table) {
            $this->db->query("ALTER TABLE `{$table}` DROP INDEX `name`");
            $this->db->query("ALTER TABLE `{$table}` ADD INDEX `{$table}_name_idx` (`name`)");
        }
    }

    public function down()
    {
        foreach ($this->tables as $table) {
            $this->db->query("ALTER TABLE `{$table}` DROP INDEX `{$table}_name_idx`");
            $this->db->query("ALTER TABLE `{$table}` ADD UNIQUE INDEX `name` (`name`)");
        }
    }
}

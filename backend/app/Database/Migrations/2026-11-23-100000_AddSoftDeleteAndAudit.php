<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Deletion is ARCHIVING for incidents and work orders: the rows and their traceability
 * journal are kept (deleted_at / deleted_by / deleted_reason) and can be restored.
 * Reference data (units, teams, attachments) is removed permanently, and only when unused.
 */
class AddSoftDeleteAndAudit extends Migration
{
    public function up()
    {
        foreach (['incidents', 'work_orders'] as $table) {
            $this->forge->addColumn($table, [
                'deleted_at'     => ['type' => 'DATETIME', 'null' => true],
                'deleted_by'     => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
                'deleted_reason' => ['type' => 'VARCHAR', 'constraint' => 500, 'null' => true],
            ]);
            $this->db->query("CREATE INDEX idx_{$table}_deleted ON {$table} (deleted_at)");
        }
    }

    public function down()
    {
        foreach (['incidents', 'work_orders'] as $table) {
            $this->forge->dropColumn($table, ['deleted_at', 'deleted_by', 'deleted_reason']);
        }
    }
}

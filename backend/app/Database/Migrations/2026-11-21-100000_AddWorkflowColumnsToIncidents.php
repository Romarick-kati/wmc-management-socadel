<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Extends the Phase 1 incidents table for the full 26-step workflow.
 * Existing columns and data are preserved.
 */
class AddWorkflowColumnsToIncidents extends Migration
{
    public function up()
    {
        $this->forge->addColumn('incidents', [
            'source'         => ['type' => 'VARCHAR', 'constraint' => 30, 'null' => true, 'after' => 'channel'],
            'latitude'       => ['type' => 'DECIMAL', 'constraint' => '10,7', 'null' => true, 'after' => 'location'],
            'longitude'      => ['type' => 'DECIMAL', 'constraint' => '10,7', 'null' => true, 'after' => 'latitude'],
            'incident_type'  => ['type' => 'VARCHAR', 'constraint' => 100, 'null' => true],
            'priority'       => ['type' => 'VARCHAR', 'constraint' => 2, 'null' => true],
            'current_step'   => ['type' => 'VARCHAR', 'constraint' => 4, 'default' => '3'],
            'target_unit_id' => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'created_by'     => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'updated_at'     => ['type' => 'DATETIME', 'null' => true],
        ]);

        $this->db->query('CREATE INDEX idx_incidents_status ON incidents (status)');
        $this->db->query('CREATE INDEX idx_incidents_priority ON incidents (priority)');
    }

    public function down()
    {
        $this->forge->dropColumn('incidents', [
            'source', 'latitude', 'longitude', 'incident_type', 'priority',
            'current_step', 'target_unit_id', 'created_by', 'updated_at',
        ]);
    }
}

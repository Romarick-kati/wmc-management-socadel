<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

class CreateWorkTables extends Migration
{
    public function up()
    {
        // Work Orders (OT) - distinct from the incident record
        $this->forge->addField([
            'id'                  => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'wo_number'           => ['type' => 'VARCHAR', 'constraint' => 30],
            'incident_id'         => ['type' => 'BIGINT', 'unsigned' => true],
            'intervention_type'   => ['type' => 'VARCHAR', 'constraint' => 100],
            'actions'             => ['type' => 'TEXT'],
            'skills'              => ['type' => 'TEXT', 'null' => true],
            'materials'           => ['type' => 'TEXT', 'null' => true],
            'resources'           => ['type' => 'TEXT', 'null' => true],
            'authorisations'      => ['type' => 'TEXT', 'null' => true],
            'team_id'             => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'team_leader'         => ['type' => 'VARCHAR', 'constraint' => 150, 'null' => true],
            'status'              => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'Created'],
            'intervention_status' => ['type' => 'VARCHAR', 'constraint' => 30, 'null' => true],
            'network_modified'    => ['type' => 'TINYINT', 'constraint' => 1, 'null' => true],
            'created_by'          => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'created_at'          => ['type' => 'DATETIME'],
            'updated_at'          => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('wo_number');
        $this->forge->addKey('incident_id');
        $this->forge->addKey('status');
        $this->forge->createTable('work_orders');

        // Traceability journal + data of each workflow step
        $this->forge->addField([
            'id'            => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'incident_id'   => ['type' => 'BIGINT', 'unsigned' => true],
            'work_order_id' => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'step_key'      => ['type' => 'VARCHAR', 'constraint' => 40],
            'step_no'       => ['type' => 'VARCHAR', 'constraint' => 4],
            'data'          => ['type' => 'LONGTEXT', 'null' => true],
            'user_id'       => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'created_at'    => ['type' => 'DATETIME'],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey('incident_id');
        $this->forge->addKey('work_order_id');
        $this->forge->addKey('step_key');
        $this->forge->createTable('workflow_events');

        // GTR network reference update tasks (Steps 22-23)
        $this->forge->addField([
            'id'                => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'task_number'       => ['type' => 'VARCHAR', 'constraint' => 30],
            'incident_id'       => ['type' => 'BIGINT', 'unsigned' => true],
            'work_order_id'     => ['type' => 'BIGINT', 'unsigned' => true],
            'status'            => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'ToProcess'],
            'modification_type' => ['type' => 'VARCHAR', 'constraint' => 150, 'null' => true],
            'description'       => ['type' => 'TEXT', 'null' => true],
            'equipment'         => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'systems_updated'   => ['type' => 'TEXT', 'null' => true],
            'assigned_to'       => ['type' => 'VARCHAR', 'constraint' => 150, 'null' => true],
            'notes'             => ['type' => 'TEXT', 'null' => true],
            'created_at'        => ['type' => 'DATETIME'],
            'updated_at'        => ['type' => 'DATETIME', 'null' => true],
            'closed_at'         => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('task_number');
        $this->forge->addKey('work_order_id');
        $this->forge->createTable('network_tasks');
    }

    public function down()
    {
        $this->forge->dropTable('network_tasks');
        $this->forge->dropTable('workflow_events');
        $this->forge->dropTable('work_orders');
    }
}

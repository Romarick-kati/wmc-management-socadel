<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Town and quarter of the incident, and requests from profiles that need a right (answered by the administrator). */
class AddTownQuarterAccessRequests extends Migration
{
    public function up()
    {
        $this->forge->addColumn('incidents', [
            'town'    => ['type' => 'VARCHAR', 'constraint' => 80, 'null' => true, 'after' => 'location'],
            'quarter' => ['type' => 'VARCHAR', 'constraint' => 120, 'null' => true, 'after' => 'town'],
        ]);
        $this->forge->addField([
            'id'          => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'user_id'     => ['type' => 'BIGINT', 'unsigned' => true],
            'step_key'    => ['type' => 'VARCHAR', 'constraint' => 40],
            'incident_id' => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'status'      => ['type' => 'VARCHAR', 'constraint' => 12, 'default' => 'pending'],
            'created_at'  => ['type' => 'DATETIME'],
            'decided_by'  => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'decided_at'  => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey('status');
        $this->forge->createTable('access_requests');
    }

    public function down()
    {
        $this->forge->dropTable('access_requests');
        $this->forge->dropColumn('incidents', ['town', 'quarter']);
    }
}

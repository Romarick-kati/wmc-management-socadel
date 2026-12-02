<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Voltage level of the reported equipment (process document, step 1: "Niveau de tension, si connu"). */
class AddVoltageLevel extends Migration
{
    public function up()
    {
        $this->forge->addColumn('incidents', [
            'voltage_level' => ['type' => 'VARCHAR', 'constraint' => 60, 'null' => true, 'after' => 'related_equipment'],
        ]);
    }

    public function down()
    {
        $this->forge->dropColumn('incidents', 'voltage_level');
    }
}

<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Duplicate check made by the system from the coordinates (flag set automatically). */
class AddAutoDuplicateCheck extends Migration
{
    public function up()
    {
        $this->forge->addColumn('incidents', [
            'duplicate_checked' => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 0],
        ]);
    }

    public function down()
    {
        $this->forge->dropColumn('incidents', 'duplicate_checked');
    }
}

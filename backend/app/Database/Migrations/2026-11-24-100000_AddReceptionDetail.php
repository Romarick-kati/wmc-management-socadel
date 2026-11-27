<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Free-text details about the reception channel (step 1: "Autre(s)" / precisions). */
class AddReceptionDetail extends Migration
{
    public function up()
    {
        $this->forge->addColumn('incidents', [
            'channel_detail' => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true, 'after' => 'channel'],
        ]);
    }

    public function down()
    {
        $this->forge->dropColumn('incidents', 'channel_detail');
    }
}

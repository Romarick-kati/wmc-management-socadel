<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Profile photo of the signed-in user (the user's own picture, not account management). */
class AddUserAvatar extends Migration
{
    public function up()
    {
        $this->forge->addColumn('users', [
            'avatar_path' => ['type' => 'VARCHAR', 'constraint' => 120, 'null' => true, 'after' => 'language'],
        ]);
    }

    public function down()
    {
        $this->forge->dropColumn('users', 'avatar_path');
    }
}

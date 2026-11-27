<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

class CreateReferenceTables extends Migration
{
    public function up()
    {
        // Users (roles listed in CDC section 13.3)
        $this->forge->addField([
            'id'              => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'full_name'       => ['type' => 'VARCHAR', 'constraint' => 120],
            'email'           => ['type' => 'VARCHAR', 'constraint' => 150],
            'password_hash'   => ['type' => 'VARCHAR', 'constraint' => 255],
            'role'            => ['type' => 'VARCHAR', 'constraint' => 40],
            'language'        => ['type' => 'VARCHAR', 'constraint' => 2, 'default' => 'fr'],
            'is_active'       => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
            'api_token_hash'  => ['type' => 'VARCHAR', 'constraint' => 64, 'null' => true],
            'token_expires_at'=> ['type' => 'DATETIME', 'null' => true],
            'created_at'      => ['type' => 'DATETIME', 'null' => true],
            'updated_at'      => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('email');
        $this->forge->createTable('users');

        // Exploitation units (targets of the Step 5 orientation)
        $this->forge->addField([
            'id'         => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'name'       => ['type' => 'VARCHAR', 'constraint' => 150],
            'zone'       => ['type' => 'VARCHAR', 'constraint' => 150, 'null' => true],
            'is_active'  => ['type' => 'TINYINT', 'constraint' => 1, 'default' => 1],
            'created_at' => ['type' => 'DATETIME', 'null' => true],
            'updated_at' => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('name');
        $this->forge->createTable('exploitation_units');

        // Field teams (CDC section 6.2 and 6.3)
        $this->forge->addField([
            'id'           => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'name'         => ['type' => 'VARCHAR', 'constraint' => 150],
            'base'         => ['type' => 'VARCHAR', 'constraint' => 150, 'null' => true],
            'zone'         => ['type' => 'VARCHAR', 'constraint' => 150, 'null' => true],
            'leader_name'  => ['type' => 'VARCHAR', 'constraint' => 150, 'null' => true],
            'members'      => ['type' => 'TEXT', 'null' => true],
            'availability' => ['type' => 'VARCHAR', 'constraint' => 20, 'default' => 'Available'],
            'created_at'   => ['type' => 'DATETIME', 'null' => true],
            'updated_at'   => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addUniqueKey('name');
        $this->forge->createTable('field_teams');
    }

    public function down()
    {
        $this->forge->dropTable('field_teams');
        $this->forge->dropTable('exploitation_units');
        $this->forge->dropTable('users');
    }
}

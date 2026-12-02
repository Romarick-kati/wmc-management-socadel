<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Coordinates of a field team's base, calculated automatically from the base name. */
class AddTeamLocation extends Migration
{
    public function up()
    {
        $this->forge->addColumn('field_teams', [
            'latitude'   => ['type' => 'DECIMAL', 'constraint' => '10,7', 'null' => true, 'after' => 'base'],
            'longitude'  => ['type' => 'DECIMAL', 'constraint' => '10,7', 'null' => true, 'after' => 'latitude'],
            'geo_status' => ['type' => 'VARCHAR', 'constraint' => 20, 'null' => true, 'after' => 'longitude'],
            'geo_source' => ['type' => 'VARCHAR', 'constraint' => 120, 'null' => true, 'after' => 'geo_status'],
        ]);
    }

    public function down()
    {
        $this->forge->dropColumn('field_teams', ['latitude', 'longitude', 'geo_status', 'geo_source']);
    }
}

<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Coordinates of each place given (location and nearby places), so the map can draw the area. */
class AddGeoPoints extends Migration
{
    public function up()
    {
        $this->forge->addColumn('incidents', [
            'geo_points' => ['type' => 'TEXT', 'null' => true, 'after' => 'geo_query'],
        ]);
    }

    public function down()
    {
        $this->forge->dropColumn('incidents', 'geo_points');
    }
}

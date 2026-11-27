<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Reporter phone, nearby places (optional, up to 3) and the automatic location result.
 * geo_status: found | not_found | no_place | unavailable | disabled | manual
 */
class AddReporterAndGeocoding extends Migration
{
    public function up()
    {
        $this->forge->addColumn('incidents', [
            'reporter_phone' => ['type' => 'VARCHAR', 'constraint' => 40, 'null' => true, 'after' => 'reporter_information'],
            'nearby_places'  => ['type' => 'TEXT', 'null' => true, 'after' => 'reported_location'],
            'geo_status'     => ['type' => 'VARCHAR', 'constraint' => 20, 'null' => true],
            'geo_source'     => ['type' => 'VARCHAR', 'constraint' => 80, 'null' => true],
            'geo_query'      => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
        ]);
    }

    public function down()
    {
        $this->forge->dropColumn('incidents', ['reporter_phone', 'nearby_places', 'geo_status', 'geo_source', 'geo_query']);
    }
}

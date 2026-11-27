<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/** Date and time the incident occurred (entered by the operator from the caller), and the duplicate link. */
class AddOccurrenceAndDuplicateLink extends Migration
{
    public function up()
    {
        $this->forge->addColumn('incidents', [
            'occurred_at'      => ['type' => 'DATETIME', 'null' => true],
            'duplicate_of_id'  => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
        ]);
    }

    public function down()
    {
        $this->forge->dropColumn('incidents', ['occurred_at', 'duplicate_of_id']);
    }
}

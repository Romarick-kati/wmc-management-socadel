<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * - wmc_settings      : adjustable rules (confirmed / provisional / to be confirmed)
 * - attachments       : files linked to an incident or a work order
 * - notifications     : in-app notifications (+ per-user read marks)
 * - incidents.reported_location : original textual location, never overwritten
 */
class AddConfigAttachmentsNotifications extends Migration
{
    public function up()
    {
        $this->forge->addField([
            'setting_key' => ['type' => 'VARCHAR', 'constraint' => 80],
            'value'       => ['type' => 'LONGTEXT', 'null' => true],
            'updated_by'  => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'updated_at'  => ['type' => 'DATETIME', 'null' => true],
        ]);
        $this->forge->addKey('setting_key', true);
        $this->forge->createTable('wmc_settings');

        $this->forge->addField([
            'id'            => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'incident_id'   => ['type' => 'BIGINT', 'unsigned' => true],
            'work_order_id' => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'category'      => ['type' => 'VARCHAR', 'constraint' => 20],
            'original_name' => ['type' => 'VARCHAR', 'constraint' => 255],
            'stored_name'   => ['type' => 'VARCHAR', 'constraint' => 80],
            'mime_type'     => ['type' => 'VARCHAR', 'constraint' => 100],
            'size_bytes'    => ['type' => 'BIGINT', 'unsigned' => true],
            'sha256'        => ['type' => 'CHAR', 'constraint' => 64],
            'description'   => ['type' => 'VARCHAR', 'constraint' => 255, 'null' => true],
            'uploaded_by'   => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'created_at'    => ['type' => 'DATETIME'],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey('incident_id');
        $this->forge->addKey('work_order_id');
        $this->forge->createTable('attachments');

        $this->forge->addField([
            'id'            => ['type' => 'BIGINT', 'unsigned' => true, 'auto_increment' => true],
            'event_type'    => ['type' => 'VARCHAR', 'constraint' => 40],
            'incident_id'   => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'work_order_id' => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'reference'     => ['type' => 'VARCHAR', 'constraint' => 60, 'null' => true],
            'target_roles'  => ['type' => 'VARCHAR', 'constraint' => 255],
            'created_by'    => ['type' => 'BIGINT', 'unsigned' => true, 'null' => true],
            'created_at'    => ['type' => 'DATETIME'],
        ]);
        $this->forge->addKey('id', true);
        $this->forge->addKey('created_at');
        $this->forge->createTable('notifications');

        $this->forge->addField([
            'notification_id' => ['type' => 'BIGINT', 'unsigned' => true],
            'user_id'         => ['type' => 'BIGINT', 'unsigned' => true],
            'read_at'         => ['type' => 'DATETIME'],
        ]);
        $this->forge->addKey(['notification_id', 'user_id'], true);
        $this->forge->createTable('notification_reads');

        $this->forge->addColumn('incidents', [
            'reported_location' => ['type' => 'TEXT', 'null' => true, 'after' => 'location'],
        ]);
        // Existing incidents: the location recorded at reception becomes the original text.
        $this->db->query('UPDATE incidents SET reported_location = location WHERE reported_location IS NULL');
    }

    public function down()
    {
        $this->forge->dropColumn('incidents', 'reported_location');
        $this->forge->dropTable('notification_reads');
        $this->forge->dropTable('notifications');
        $this->forge->dropTable('attachments');
        $this->forge->dropTable('wmc_settings');
    }
}

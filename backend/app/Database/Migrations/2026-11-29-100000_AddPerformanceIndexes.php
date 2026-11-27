<?php

namespace App\Database\Migrations;

use CodeIgniter\Database\Migration;

/**
 * Indexes for the queries that run on every screen (overview, lists, process, analytics).
 * An index that already exists is skipped, so the migration can be run again safely.
 */
class AddPerformanceIndexes extends Migration
{
    private const INDEXES = [
        'incidents'       => [['idx_inc_received', ['received_at']], ['idx_inc_town_quarter', ['town', 'quarter']], ['idx_inc_channel', ['channel']]],
        'workflow_events' => [['idx_ev_step', ['step_key', 'incident_id']], ['idx_ev_wo', ['work_order_id', 'step_key']]],
        'work_orders'     => [['idx_wo_incident', ['incident_id']], ['idx_wo_status', ['status']]],
        'attachments'     => [['idx_att_incident', ['incident_id']]],
        'notifications'   => [['idx_notif_created', ['created_at']]],
    ];

    public function up()
    {
        foreach (self::INDEXES as $table => $list) {
            foreach ($list as [$name, $cols]) {
                $exists = $this->db->query("SHOW INDEX FROM `{$table}` WHERE Key_name = ?", [$name])->getNumRows() > 0;
                if (! $exists) {
                    $this->db->query("CREATE INDEX `{$name}` ON `{$table}` (`" . implode('`,`', $cols) . '`)');
                }
            }
        }
    }

    public function down()
    {
        foreach (self::INDEXES as $table => $list) {
            foreach ($list as [$name]) {
                $exists = $this->db->query("SHOW INDEX FROM `{$table}` WHERE Key_name = ?", [$name])->getNumRows() > 0;
                if ($exists) { $this->db->query("DROP INDEX `{$name}` ON `{$table}`"); }
            }
        }
    }
}

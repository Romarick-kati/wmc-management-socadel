<?php

namespace App\Controllers;

/**
 * Counts only. MTTR, MTBF and SLA formulas have not been supplied (step 25),
 * so they are deliberately not computed.
 */
class StatsController extends ApiController
{
    private function group(string $table, string $col, string $where = ''): array
    {
        $rows = db_connect()->query("SELECT $col AS k, COUNT(*) AS n FROM $table $where GROUP BY $col")->getResultArray();
        $out  = [];
        foreach ($rows as $r) { $out[$r['k'] ?? 'none'] = (int) $r['n']; }

        return $out;
    }

    public function index()
    {
        $db = db_connect();

        $pendingValidation = (int) $db->query(
            "SELECT COUNT(*) AS n FROM work_orders w WHERE w.status = 'Done' AND w.deleted_at IS NULL AND NOT EXISTS (
                SELECT 1 FROM workflow_events e WHERE e.work_order_id = w.id AND e.step_key = 'wmc_validation'
                 AND e.id = (SELECT MAX(e2.id) FROM workflow_events e2 WHERE e2.work_order_id = w.id AND e2.step_key = 'wmc_validation')
                 AND e.data LIKE '%\"validated\"%')"
        )->getRow()->n;

        return $this->ok([
            'incidents' => [
                'total'      => (int) $db->table('incidents')->where('deleted_at IS NULL', null, false)->countAllResults(),
                'by_status'  => $this->group('incidents', 'status', 'WHERE deleted_at IS NULL'),
                'by_priority'=> $this->group('incidents', 'priority', 'WHERE deleted_at IS NULL'),
                'by_channel' => $this->group('incidents', 'channel', 'WHERE deleted_at IS NULL'),
                'by_step'    => $this->group('incidents', 'current_step', "WHERE status <> 'Closed' AND deleted_at IS NULL"),
            ],
            'work_orders' => [
                'total'               => (int) $db->table('work_orders')->where('deleted_at IS NULL', null, false)->countAllResults(),
                'by_status'           => $this->group('work_orders', 'status', 'WHERE deleted_at IS NULL'),
                'by_intervention'     => $this->group('work_orders', 'intervention_status', 'WHERE intervention_status IS NOT NULL AND deleted_at IS NULL'),
                'pending_validation'  => $pendingValidation,
            ],
            'teams'          => $this->group('field_teams', 'availability'),
            'network_tasks'  => $this->group('network_tasks', 'status'),
            'recent'         => $db->table('incidents')->where('deleted_at IS NULL', null, false)->orderBy('id', 'DESC')->limit(6)->get()->getResultArray(),
        ]);
    }
}

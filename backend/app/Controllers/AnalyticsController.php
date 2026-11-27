<?php

namespace App\Controllers;

use App\Libraries\Workflow;

/** Read-only figures for the analytics charts (archived items are excluded). */
class AnalyticsController extends ApiController
{
    public function index()
    {
        $db = db_connect();

        // Incidents received per day, last 30 days (days without incidents are shown as 0)
        $perDay = $db->query("SELECT DATE(received_at) d, COUNT(*) n FROM incidents
                              WHERE deleted_at IS NULL AND received_at >= DATE_SUB(CURDATE(), INTERVAL 29 DAY) GROUP BY d")->getResultArray();
        $map = array_column($perDay, 'n', 'd');
        $days = [];
        for ($i = 29; $i >= 0; $i--) {
            $d = date('Y-m-d', strtotime("-$i day"));
            $days[] = ['date' => $d, 'count' => (int) ($map[$d] ?? 0)];
        }

        // Incidents that have reached each step (distinct incidents with that step recorded)
        $funnel = [];
        foreach (Workflow::steps() as $key => $step) {
            $n = (int) $db->query("SELECT COUNT(DISTINCT e.incident_id) n FROM workflow_events e
                                   JOIN incidents i ON i.id = e.incident_id AND i.deleted_at IS NULL
                                   WHERE e.step_key = ?", [$key])->getRow()->n;
            $funnel[] = ['step' => $step['no'], 'key' => $key, 'count' => $n];
        }

        $counts = fn (string $sql) => array_map(fn ($r) => ['label' => $r['k'] ?? 'none', 'count' => (int) $r['n']], $db->query($sql)->getResultArray());

        return $this->ok([
            'incidents_per_day' => $days,
            'by_priority' => $counts("SELECT priority k, COUNT(*) n FROM incidents WHERE deleted_at IS NULL GROUP BY priority"),
            'by_channel'  => $counts("SELECT channel k, COUNT(*) n FROM incidents WHERE deleted_at IS NULL GROUP BY channel"),
            'by_status'   => $counts("SELECT status k, COUNT(*) n FROM incidents WHERE deleted_at IS NULL GROUP BY status"),
            'work_orders_by_status' => $counts("SELECT status k, COUNT(*) n FROM work_orders WHERE deleted_at IS NULL GROUP BY status"),
            'teams_by_availability' => $counts("SELECT availability k, COUNT(*) n FROM field_teams GROUP BY availability"),
            'network_by_status'     => $counts("SELECT status k, COUNT(*) n FROM network_tasks GROUP BY status"),
            'funnel' => $funnel,
            'totals' => [
                'incidents' => (int) $db->query("SELECT COUNT(*) n FROM incidents WHERE deleted_at IS NULL")->getRow()->n,
                'closed'    => (int) $db->query("SELECT COUNT(*) n FROM incidents WHERE deleted_at IS NULL AND status='Closed'")->getRow()->n,
                'located'   => (int) $db->query("SELECT COUNT(*) n FROM incidents WHERE deleted_at IS NULL AND latitude IS NOT NULL")->getRow()->n,
            ],
        ]);
    }
}

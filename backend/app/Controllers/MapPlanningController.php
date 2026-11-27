<?php

namespace App\Controllers;

use App\Libraries\Access;
use App\Libraries\Settings;

/** Proposed features: geographical map of incidents and planning of interventions. */
class MapPlanningController extends ApiController
{
    public function map()
    {
        if ($deny = Access::deny('maps')) { return $deny; }
        $b = db_connect()->table('incidents')->where('deleted_at IS NULL', null, false)
            ->select('id, incident_number, status, priority, location, reported_location, latitude, longitude, incident_type, received_at, current_step, geo_points, geo_status');
        foreach (['status', 'priority'] as $f) {
            $v = $this->request->getGet($f);
            if ($v) { $b->where($f, $v); }
        }
        $all = array_map(fn ($r) => [
            ...$r,
            'id'        => (int) $r['id'],
            'latitude'  => $r['latitude'] === null ? null : (float) $r['latitude'],
            'longitude' => $r['longitude'] === null ? null : (float) $r['longitude'],
            'current_step' => (string) $r['current_step'],
        ], $b->orderBy('id', 'DESC')->limit(1000)->get()->getResultArray());
        foreach ($all as &$r) { $r['geo_points'] = $r['geo_points'] ? json_decode($r['geo_points'], true) : []; }
        unset($r);
        $with = array_values(array_filter($all, fn ($r) => $r['latitude'] !== null && $r['longitude'] !== null));
        $without = array_values(array_filter($all, fn ($r) => $r['latitude'] === null || $r['longitude'] === null));

        return $this->ok(['with_coordinates' => $with, 'without_coordinates' => $without]);
    }

    public function planning()
    {
        if ($deny = Access::deny('planning')) { return $deny; }
        $rows = db_connect()->query(
            "SELECT w.id, w.wo_number, w.status, w.intervention_status, w.team_id, w.team_leader, w.skills, w.materials, w.resources, w.authorisations,
                    t.name AS team_name, i.id AS incident_id, i.incident_number, i.priority, i.location,
                    (SELECT e.data FROM workflow_events e WHERE e.work_order_id = w.id AND e.step_key = 'planning' ORDER BY e.id DESC LIMIT 1) AS plan
               FROM work_orders w
               JOIN incidents i ON i.id = w.incident_id
               LEFT JOIN field_teams t ON t.id = w.team_id
              WHERE w.status <> 'Closed' AND w.deleted_at IS NULL AND i.deleted_at IS NULL
              ORDER BY w.id DESC"
        )->getResultArray();

        $planned = [];
        $unplanned = [];
        foreach ($rows as $r) {
            $plan = $r['plan'] ? json_decode($r['plan'], true) : [];
            unset($r['plan']);
            $r['planned_start']           = $plan['planned_start'] ?? null;
            $r['planned_end']             = $plan['planned_end'] ?? null;
            $r['permits_authorisations']  = $plan['permits_authorisations'] ?? null;
            $r['network_constraints']     = $plan['network_constraints'] ?? null;
            $r['id'] = (int) $r['id'];
            $r['incident_id'] = (int) $r['incident_id'];
            $r['team_id'] = $r['team_id'] === null ? null : (int) $r['team_id'];
            $r['planned_start'] ? $planned[] = $r : $unplanned[] = $r;
        }
        usort($planned, fn ($a, $b) => strcmp($a['planned_start'], $b['planned_start']));

        $conflicts = [];
        if (Settings::get('planning.conflict_check')) {
            foreach ($planned as $i => $a) {
                for ($j = $i + 1; $j < count($planned); $j++) {
                    $b = $planned[$j];
                    if (! $a['team_id'] || $a['team_id'] !== $b['team_id']) { continue; }
                    $aEnd = $a['planned_end'] ?: $a['planned_start'];
                    $bEnd = $b['planned_end'] ?: $b['planned_start'];
                    if ($a['planned_start'] < $bEnd && $b['planned_start'] < $aEnd) {
                        $conflicts[] = ['team_id' => (int) $a['team_id'], 'team_name' => $a['team_name'], 'work_orders' => [$a['wo_number'], $b['wo_number']]];
                    }
                }
            }
        }

        return $this->ok(['planned' => $planned, 'unplanned' => $unplanned, 'conflicts' => $conflicts]);
    }
}

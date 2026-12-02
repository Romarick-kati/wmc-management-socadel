<?php

namespace App\Controllers;

use App\Libraries\Access;
use App\Libraries\Guard;
use App\Libraries\Auth;
use App\Libraries\Notifier;
use App\Libraries\Workflow;
use App\Models\WorkOrderModel;

/** Step 6 : creation of the Work Order(s). A Work Order is distinct from its incident. */
class WorkOrderController extends ApiController
{
    public function index()
    {
        $b = db_connect()->table('work_orders w')
            ->where('w.deleted_at IS NULL', null, false)
            ->select("w.*, i.incident_number, i.priority, i.location, t.name AS team_name, (SELECT e.data FROM workflow_events e WHERE e.work_order_id = w.id AND e.step_key = 'wmc_validation' ORDER BY e.id DESC LIMIT 1) AS validation_data")
            ->join('incidents i', 'i.id = w.incident_id')
            ->join('field_teams t', 't.id = w.team_id', 'left');

        foreach (['status', 'incident_id', 'intervention_status'] as $f) {
            $v = $this->request->getGet($f);
            if ($v !== null && $v !== '') { $b->where("w.$f", $v); }
        }
        $q = trim((string) $this->request->getGet('q'));
        if ($q !== '') {
            $b->groupStart()->like('w.wo_number', $q)->orLike('i.incident_number', $q)->orLike('w.actions', $q)->groupEnd();
        }

        $rows = $b->orderBy('w.id', 'DESC')->limit(200)->get()->getResultArray();
        foreach ($rows as &$r) {
            $v = $r['validation_data'] ? json_decode($r['validation_data'], true) : null;
            $r['validation'] = $v['decision'] ?? null;
            unset($r['validation_data']);
        }

        return $this->ok(['data' => $rows]);
    }

    public function show($id = null)
    {
        $db = db_connect();
        $wo = $db->table('work_orders w')->select('w.*, t.name AS team_name')
            ->where('w.deleted_at IS NULL', null, false)
            ->join('field_teams t', 't.id = w.team_id', 'left')->where('w.id', (int) $id)->get()->getRowArray();
        if (! $wo) {
            return $this->fail('Work order not found.', 404);
        }
        $incident = $db->table('incidents')->where('id', $wo['incident_id'])->get()->getRowArray();
        $events   = array_values(array_filter($this->events((int) $wo['incident_id']), fn ($e) => (int) $e['work_order_id'] === (int) $wo['id']));
        $tasks    = $db->table('network_tasks')->where('work_order_id', $wo['id'])->get()->getResultArray();

        return $this->ok(['work_order' => $wo, 'incident' => $incident, 'events' => $events, 'network_tasks' => $tasks]);
    }

    public function create()
    {
        if ($deny = Guard::roles([Access::ROLE_OPERATOR])) { return $deny; }
        $in = $this->input();
        [$data, $errors] = Workflow::sanitize([
            'incident_id'       => ['t' => 'int', 'req' => true],
            'intervention_type' => ['t' => 'text', 'req' => true],
            'actions'           => ['t' => 'text', 'req' => true],
            'skills'            => ['t' => 'text'],
            'materials'         => ['t' => 'text'],
            'resources'         => ['t' => 'text'],
            'authorisations'    => ['t' => 'text'],
        ], $in);
        if ($errors) {
            return $this->fail('Invalid or missing values.', 422, $errors);
        }

        $db       = db_connect();
        $incident = $db->table('incidents')->where('id', $data['incident_id'])->where('deleted_at IS NULL', null, false)->get()->getRowArray();
        if (! $incident) {
            return $this->fail('Incident not found.', 404);
        }
        if (! $db->table('workflow_events')->where('incident_id', $incident['id'])->where('step_key', 'orient')->countAllResults()) {
            return $this->fail('The incident must be oriented to an exploitation unit (step 5) first.', 409);
        }
        if ($incident['status'] === 'Closed') {
            return $this->fail('This incident is closed.', 409);
        }

        $now = \App\Libraries\Clock::now();
        $db->transBegin();
        try {
            $data['wo_number']  = 'TMP-' . bin2hex(random_bytes(6));
            $data['status']     = 'Created';
            $data['created_by'] = Auth::id();
            $data['created_at'] = $now;
            $model = new WorkOrderModel();
            $id    = $model->insert($data, true);
            $number = 'OT-' . date('Y') . '-' . str_pad((string) $id, 6, '0', STR_PAD_LEFT);
            $model->update($id, ['wo_number' => $number]);
            $this->journal((int) $incident['id'], (int) $id, 'work_order_created', '6', [
                'wo_number' => $number, 'intervention_type' => $data['intervention_type'],
            ]);
            $db->table('incidents')->where('id', $incident['id'])->update(['current_step' => '7', 'updated_at' => $now]);
            if ($db->transStatus() === false) {
                throw new \RuntimeException('Transaction failed.');
            }
            $db->transCommit();
        } catch (\Throwable $e) {
            $db->transRollback();
            log_message('error', 'Work order creation failed: ' . $e->getMessage());

            return $this->fail('The work order could not be created.', 500);
        }

        Notifier::emit('work_order_created', (int) $incident['id'], (int) $id, $number);

        return $this->ok(['message' => 'Work order created.', 'work_order' => $model->find($id)], 201);
    }

    /**
     * Open incidents that are ready for a work order (oriented to an exploitation unit, not closed or archived),
     * so that the user can choose one. The incident keeps its own number; nothing is typed.
     */
    public function eligible()
    {
        if ($deny = Access::deny('work_orders')) { return $deny; }
        $rows = db_connect()->table('incidents i')
            ->select("i.id, i.incident_number, i.location, i.town, i.quarter, i.priority, i.status, i.received_at, i.target_unit_id,
                      (SELECT COUNT(*) FROM work_orders w WHERE w.incident_id = i.id AND w.deleted_at IS NULL) AS work_orders_count", false)
            ->where('i.deleted_at IS NULL', null, false)
            ->where('i.status <>', 'Closed')
            ->where('i.target_unit_id IS NOT NULL', null, false)
            ->orderBy('i.received_at', 'DESC')->limit(200)->get()->getResultArray();

        return $this->ok(['data' => array_map(fn ($r) => array_merge($r, ['id' => (int) $r['id'], 'work_orders_count' => (int) $r['work_orders_count']]), $rows)]);
    }

    /**
     * Arrival time of the assigned team at the incident, calculated by the system from the team's base
     * and the incident's position, with traffic (Libraries/Travel). No manual input is needed.
     */
    public function autoTravel($id = null)
    {
        if ($deny = Access::deny('work_orders')) { return $deny; }
        $db = db_connect();
        $wo = $db->table('work_orders w')->select('w.id, w.incident_id, w.team_id, t.latitude AS team_lat, t.longitude AS team_lng, t.name AS team_name, t.geo_status AS team_geo, i.latitude AS inc_lat, i.longitude AS inc_lng')
            ->join('field_teams t', 't.id = w.team_id', 'left')->join('incidents i', 'i.id = w.incident_id', 'left')
            ->where('w.id', (int) $id)->get()->getRowArray();
        if (! $wo) { return $this->fail('Work order not found.', 404); }
        if (empty($wo['team_id'])) { return $this->fail('A field team must be designated first (step 9).', 409); }
        if ($wo['team_lat'] === null || $wo['team_lng'] === null) {
            return $this->fail('The team base has not been located (' . ($wo['team_geo'] ?? 'no base') . '). Check the base name, or place the team on the map.', 409, ['team' => $wo['team_geo'] ?? 'no_base']);
        }
        if ($wo['inc_lat'] === null || $wo['inc_lng'] === null) {
            return $this->fail('The incident has no position yet.', 409);
        }
        $depart = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
        if (! empty($this->input()['depart_at'])) {
            try { $depart = (new \DateTimeImmutable((string) $this->input()['depart_at']))->setTimezone(new \DateTimeZone('UTC')); }
            catch (\Exception $e) { return $this->fail('Invalid departure time.', 422, ['depart_at' => 'invalid']); }
        }
        $est = \App\Libraries\Travel::estimate((float) $wo['team_lat'], (float) $wo['team_lng'], (float) $wo['inc_lat'], (float) $wo['inc_lng'], $depart);

        return $this->ok(['data' => array_merge($est, ['team' => $wo['team_name'], 'origin' => 'team base (automatic)'])]);
    }
}

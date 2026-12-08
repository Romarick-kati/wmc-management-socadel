<?php

namespace App\Controllers;

use App\Libraries\Access;
use App\Libraries\Auth;
use App\Libraries\Locator;
use App\Libraries\Notifier;
use App\Libraries\Workflow;
use App\Models\IncidentModel;

/**
 * Steps 1-2 : incident detection is outside the platform; reception and registration happen here.
 */
class IncidentController extends ApiController
{
    /** Information the operator may record or complete at reception (all optional). */
    private function receptionFields(array $in): array
    {
        $errors = [];
        $data   = [];

        foreach (['reporter_information', 'reporter_phone', 'location', 'town', 'quarter', 'description', 'related_equipment', 'incident_type', 'voltage_level'] as $f) {
            if (isset($in[$f]) && $in[$f] !== '') {
                $data[$f] = mb_substr(trim((string) $in[$f]), 0, 5000);
            }
        }
        foreach (['channel' => Workflow::CHANNELS, 'source' => Workflow::SOURCES] as $f => $allowed) {
            if (isset($in[$f]) && $in[$f] !== '') {
                if (! in_array($in[$f], $allowed, true)) { $errors[$f] = 'invalid'; } else { $data[$f] = $in[$f]; }
            }
        }
        if (isset($in['occurred_at']) && $in['occurred_at'] !== '') {
            $ts = strtotime((string) $in['occurred_at']);
            if ($ts === false) { $errors['occurred_at'] = 'invalid'; } else { $data['occurred_at'] = date('Y-m-d H:i:s', $ts); }
        }
        if (isset($in['received_at']) && $in['received_at'] !== '') {
            $ts = strtotime((string) $in['received_at']);
            if ($ts === false) { $errors['received_at'] = 'invalid'; } else { $data['received_at'] = date('Y-m-d H:i:s', $ts); }
        }
        // The occurrence time cannot be after the reception time (same rule as the screen).
        $errors = $errors + Workflow::incidentTimeErrors($data);
        // A report received by telephone must record the caller's number (reception rule).
        if (($in['channel'] ?? '') === 'phone' && trim((string) ($in['reporter_phone'] ?? '')) === '') {
            $errors['reporter_phone'] = 'required';
        }
        foreach (['latitude' => 90, 'longitude' => 180] as $f => $max) {
            if (isset($in[$f]) && $in[$f] !== '' && $in[$f] !== null) {
                if (! is_numeric($in[$f]) || abs((float) $in[$f]) > $max) { $errors[$f] = 'invalid'; } else { $data[$f] = (float) $in[$f]; }
            }
        }

        return [$data, $errors];
    }

    public function index()
    {
        $q       = trim((string) $this->request->getGet('q'));
        $page    = max(1, (int) $this->request->getGet('page'));
        $perPage = min(100, max(1, (int) ($this->request->getGet('per_page') ?: 10)));

        $b = db_connect()->table('incidents i')
            ->where('i.deleted_at IS NULL', null, false)
            ->select('i.*, u.name AS target_unit_name')
            ->join('exploitation_units u', 'u.id = i.target_unit_id', 'left');

        foreach (['status', 'priority', 'channel', 'current_step'] as $f) {
            $v = $this->request->getGet($f);
            if ($v !== null && $v !== '') {
                $v === 'none' && $f === 'priority' ? $b->where('i.priority IS NULL', null, false) : $b->where("i.$f", $v);
            }
        }
        $steps = array_filter(explode(',', (string) $this->request->getGet('steps')));
        if ($steps) {
            $b->whereIn('i.current_step', $steps)->where('i.status <>', 'Closed');
        }
        if ($q !== '') {
            $b->groupStart()
                ->like('i.incident_number', $q)->orLike('i.location', $q)
                ->orLike('i.description', $q)->orLike('i.reporter_information', $q)
              ->groupEnd();
        }

        $total = (clone $b)->countAllResults(false);
        $rows  = $b->orderBy('i.id', 'DESC')->limit($perPage, ($page - 1) * $perPage)->get()->getResultArray();

        return $this->ok([
            // 'incidents' and 'count' keep the response shape of the original Phase 1 endpoint
            'incidents' => $rows,
            'count'     => count($rows),
            'data' => $rows,
            'meta' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => (int) ceil($total / $perPage)],
        ]);
    }

    public function show($id = null)
    {
        $incident = (new IncidentModel())->where('deleted_at IS NULL', null, false)->find((int) $id);
        if (! $incident) {
            return $this->fail('Incident not found.', 404);
        }

        $db   = db_connect();
        $unit = $incident['target_unit_id'] ? $db->table('exploitation_units')->where('id', $incident['target_unit_id'])->get()->getRowArray() : null;
        $wos  = $db->table('work_orders w')->select('w.*, t.name AS team_name')
            ->where('w.deleted_at IS NULL', null, false)
            ->join('field_teams t', 't.id = w.team_id', 'left')
            ->where('w.incident_id', $incident['id'])->orderBy('w.id')->get()->getResultArray();
        $tasks = $db->table('network_tasks')->where('incident_id', $incident['id'])->orderBy('id')->get()->getResultArray();

        $creator = $incident['created_by'] ? db_connect()->table('users')->select('full_name')->where('id', $incident['created_by'])->get()->getRowArray() : null;
        $incident['created_by_name'] = $creator['full_name'] ?? null;

        return $this->ok([
            'incident'      => $incident,
            'target_unit'   => $unit,
            'work_orders'   => $wos,
            'network_tasks' => $tasks,
            'events'        => $this->events((int) $incident['id']),
        ]);
    }

    /** Step 2 : register an incident. Missing information never blocks registration. */
    public function create()
    {
        if ($deny = Access::deny('reception')) { return $deny; }
        [$data, $errors] = $this->receptionFields($this->input());
        if ($errors) {
            return $this->fail('Some values have an invalid format.', 422, $errors);
        }

        $now                  = $this->registrationInstant($this->input());
        $data['received_at']  = $data['received_at'] ?? $now;
        $data['created_at']   = $now;
        $data['status']       = 'New';
        $data['current_step'] = '3';
        $data['created_by']   = Auth::id();
        // The location as reported is kept for ever; qualification may later refine `location`.
        $data['reported_location'] = $data['location'] ?? null;

        $model = new IncidentModel();
        $db    = db_connect();
        $db->transBegin();

        try {
            $data['incident_number'] = 'TEMP-' . bin2hex(random_bytes(8));
            $id = $model->insert($data, true);
            if (! $id) {
                throw new \RuntimeException('Incident could not be saved.');
            }

            $number = 'WMC-' . date('Y') . '-' . str_pad((string) $id, 6, '0', STR_PAD_LEFT);
            $model->update($id, ['incident_number' => $number]);
            $this->journal((int) $id, null, 'reception', '2', array_diff_key($data, ['incident_number' => 1, 'created_by' => 1]));

            if ($db->transStatus() === false) {
                throw new \RuntimeException('Database transaction failed.');
            }
            $db->transCommit();
        } catch (\Throwable $e) {
            $db->transRollback();
            log_message('error', 'Incident registration failed: ' . $e->getMessage());

            return $this->fail('Incident registration failed.', 500);
        }

        Notifier::emit('incident_registered', (int) $id, null, $number);
        // Automatic coordinates from the place name (after the record is safely saved).
        $this->locate((int) $id, $model);

        return $this->ok([
            'message'         => 'Incident registered successfully.',
            'incident_id'     => (int) $id,
            'incident_number' => $number,
            'status'          => 'New',
            'incident'        => $model->find($id),
        ], 201);
    }

    /** Complete or correct the reception information (e.g. location adjusted by the operator). */
    public function update($id = null)
    {
        if ($deny = Access::deny('reception')) { return $deny; }
        $model    = new IncidentModel();
        $incident = $model->where('deleted_at IS NULL', null, false)->find((int) $id);
        if (! $incident) {
            return $this->fail('Incident not found.', 404);
        }

        [$data, $errors] = $this->receptionFields($this->input());
        if ($errors) {
            return $this->fail('Some values have an invalid format.', 422, $errors);
        }
        if (! $data) {
            return $this->ok(['incident' => $incident]);
        }

        $data['updated_at'] = \App\Libraries\Clock::now();
        $model->update($incident['id'], $data);
        // A corrected place moves the incident on the map: coordinates and duplicate check follow the new place.
        if (array_intersect_key($data, array_flip(['location', 'quarter', 'town']))) {
            Locator::apply((int) $incident['id']);
        }
        $this->journal((int) $incident['id'], null, 'info_update', '2', $data);

        return $this->ok(['incident' => $model->find($incident['id'])]);
    }

    private function locate(int $id, IncidentModel $model): void
    {
        Locator::apply($id);
    }

    /** Operator asks again for the coordinates (after a correction of the place name). */
    public function geocode($id = null)
    {
        if ($deny = Access::deny('reception')) { return $deny; }
        $model = new IncidentModel();
        if (! $model->where('deleted_at IS NULL', null, false)->find((int) $id)) { return $this->fail('Incident not found.', 404); }
        $this->locate((int) $id, $model);

        return $this->ok(['incident' => $model->find((int) $id)]);
    }

    /**
     * Qualification, "traiter les doublons": incidents that look similar, for the operator to compare.
     * Rule used for the list only (the definition of a duplicate is still to be confirmed by Eneo):
     * same town, open incident, received in the last 30 days, and same district or same place name.
     */
    public function duplicates($id = null)
    {
        if ($deny = Access::deny('qualification')) { return $deny; }
        $db  = db_connect();
        $inc = $db->table('incidents')->where('id', (int) $id)->where('deleted_at IS NULL', null, false)->get()->getRowArray();
        if (! $inc) { return $this->fail('Incident not found.', 404); }

        return $this->ok(['data' => array_map(fn ($r) => array_merge($r, ['id' => (int) $r['id']]), \App\Libraries\Duplicates::check((int) $id))]);

        $since = date('Y-m-d H:i:s', strtotime(\App\Libraries\Clock::now()) - 30 * 86400);
        $b = $db->table('incidents')
            ->select('id, incident_number, location, quarter, town, received_at, status')
            ->where('id <>', (int) $id)->where('deleted_at IS NULL', null, false)
            ->where('status <>', 'Closed')->where('received_at >=', $since);
        if (! empty($inc['town'])) { $b->where('town', $inc['town']); }
        $b->groupStart();
        $hit = false;
        if (! empty($inc['quarter'])) { $b->where('quarter', $inc['quarter']); $hit = true; }
        if (! empty($inc['location'])) { $hit ? $b->orLike('location', $inc['location']) : $b->like('location', $inc['location']); $hit = true; }
        if (! $hit) { $b->where('1 = 0', null, false); }
        $b->groupEnd();

        $rows = array_map(fn ($r) => array_merge($r, ['id' => (int) $r['id']]), $b->orderBy('received_at', 'DESC')->limit(10)->get()->getResultArray());

        return $this->ok(['data' => $rows]);
    }

    /**
     * Registration time: the moment on the device that saves the report, in Cameroon time, so that the
     * record shows the same time as the user's computer and phone. The server clock is used when the
     * device time is missing or more than one day away from it.
     */
    private function registrationInstant(array $in): string
    {
        $tz     = new \DateTimeZone('UTC');
        $server = new \DateTimeImmutable('now', $tz);
        $client = $in['client_at'] ?? null;
        if (is_string($client) && $client !== '') {
            try {
                $d = new \DateTimeImmutable($client);
                if (abs($d->getTimestamp() - $server->getTimestamp()) <= 86400) {
                    return $d->setTimezone($tz)->format('Y-m-d H:i:s');
                }
            } catch (\Exception $e) {
                // not a valid date: the server clock is used
            }
        }

        return $server->format('Y-m-d H:i:s');
    }

    /** Position placed by hand on the map (exact position, instead of the place name). */
    public function setPosition($id = null)
    {
        if ($deny = Access::deny('qualification')) { return $deny; }
        $in  = $this->input();
        $lat = filter_var($in['latitude'] ?? null, FILTER_VALIDATE_FLOAT);
        $lng = filter_var($in['longitude'] ?? null, FILTER_VALIDATE_FLOAT);
        if ($lat === false || $lng === false || $lat === null || $lng === null || abs($lat) > 90 || abs($lng) > 180) {
            return $this->fail('Invalid coordinates.', 422, ['latitude' => 'invalid']);
        }
        $db = db_connect();
        $row = $db->table('incidents')->where('id', (int) $id)->where('deleted_at IS NULL', null, false)->get()->getRowArray();
        if (! $row) { return $this->fail('Incident not found.', 404); }
        $db->table('incidents')->where('id', (int) $id)->update([
            'latitude' => round((float) $lat, 7), 'longitude' => round((float) $lng, 7),
            'geo_status' => 'found', 'geo_source' => 'Placed by hand on the map', 'geo_query' => null,
        ]);
        \App\Libraries\Duplicates::check((int) $id);
        // Inside Cameroon: 1.6 to 13.1 N, 8.4 to 16.3 E (a warning only, the position is kept)
        $inside = $lat >= 1.6 && $lat <= 13.1 && $lng >= 8.4 && $lng <= 16.3;

        return $this->ok(['message' => 'Position saved.', 'latitude' => (float) $lat, 'longitude' => (float) $lng, 'inside_cameroon' => $inside]);
    }

    /** Time to reach the incident from a team position, with traffic (see Libraries/Travel). */
    public function travel($id = null)
    {
        if ($deny = Access::deny('work_orders')) { return $deny; }
        $in   = $this->input();
        $from = [filter_var($in['from_lat'] ?? null, FILTER_VALIDATE_FLOAT), filter_var($in['from_lng'] ?? null, FILTER_VALIDATE_FLOAT)];
        if (in_array(false, $from, true) || in_array(null, $from, true) || abs($from[0]) > 90 || abs($from[1]) > 180) {
            return $this->fail('Invalid team position.', 422, ['from' => 'invalid']);
        }
        $db  = db_connect();
        $row = $db->table('incidents')->select('latitude, longitude')->where('id', (int) $id)->get()->getRowArray();
        if (! $row) { return $this->fail('Incident not found.', 404); }
        if ($row['latitude'] === null || $row['longitude'] === null) {
            return $this->fail('The incident has no position yet. Place it on the map first.', 409);
        }
        $depart = new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
        if (! empty($in['depart_at'])) {
            try { $depart = (new \DateTimeImmutable((string) $in['depart_at']))->setTimezone(new \DateTimeZone('UTC')); }
            catch (\Exception $e) { return $this->fail('Invalid departure time.', 422, ['depart_at' => 'invalid']); }
        }

        return $this->ok(['data' => \App\Libraries\Travel::estimate((float) $from[0], (float) $from[1], (float) $row['latitude'], (float) $row['longitude'], $depart)]);
    }
}

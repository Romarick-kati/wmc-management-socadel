<?php

namespace App\Controllers;

use App\Libraries\Access;
use App\Libraries\Notifier;
use App\Libraries\Settings;
use App\Libraries\Workflow;

/**
 * Records one workflow step (3 to 26) on an incident or on a work order.
 * Every recording is written to the traceability journal (workflow_events).
 *
 * The rules applied here come from the adjustable settings (see Libraries/Settings.php):
 * rules that the documents do not define are OFF or empty by default.
 */
class WorkflowController extends ApiController
{
    public function incidentStep($id = null, $key = null)
    {
        return $this->record('incident', (int) $id, (string) $key);
    }

    public function workOrderStep($id = null, $key = null)
    {
        return $this->record('work_order', (int) $id, (string) $key);
    }

    private function record(string $scope, int $id, string $key)
    {
        $db    = db_connect();
        $steps = Workflow::steps();

        if (! isset($steps[$key]) || $steps[$key]['scope'] !== $scope) {
            return $this->fail('Unknown workflow step for this record.', 404);
        }
        if ($deny = Access::denyStep($key)) {
            return $deny;
        }
        $step = $steps[$key];

        $wo = null;
        if ($scope === 'work_order') {
            $wo = $db->table('work_orders')->where('id', $id)->where('deleted_at IS NULL', null, false)->get()->getRowArray();
            if (! $wo) {
                return $this->fail('Work order not found.', 404);
            }
            $incidentId = (int) $wo['incident_id'];
        } else {
            $incidentId = $id;
        }

        $incident = $db->table('incidents')->where('id', $incidentId)->where('deleted_at IS NULL', null, false)->get()->getRowArray();
        if (! $incident) {
            return $this->fail('Incident not found.', 404);
        }
        if ($incident['status'] === 'Closed' && $key !== 'rex') {
            return $this->fail('This incident is closed.', 409, ['status' => 'closed']);
        }

        // Official sequence of the consolidated workflow (can be relaxed in Settings)
        if (Settings::get('workflow.enforce_order')) {
            foreach ($step['requires'] as $req) {
                $b = $db->table('workflow_events')->where('incident_id', $incidentId)->where('step_key', $req);
                if ($scope === 'work_order') {
                    $b->where('work_order_id', $id);
                }
                if ($b->countAllResults() === 0) {
                    return $this->fail("Step '{$req}' must be recorded first.", 409, ['requires' => $req]);
                }
            }
        }

        $input = $this->input();
        [$data, $errors] = Workflow::sanitize($step['fields'], $input);
        $errors = $errors + $this->configErrors($key, $incident, $data, $input);
        if ($errors) {
            return $this->fail('Invalid or missing values.', 422, $errors);
        }
        if ($key === 'wmc_validation') {
            $data['checklist'] = $this->checkedItems($input);
        }
        if ($key === 'priority') {
            $sug = $this->matrixSuggestion((int) $incidentId);
            if ($sug) { $data['matrix_suggestion'] = $sug; }
        }

        if ($key === 'qualify' && trim((string) ($input['duplicate_of'] ?? '')) !== '') {
            $number = trim((string) $input['duplicate_of']);
            $original = $db->table('incidents')->select('id')->where('incident_number', $number)->where('id <>', $incidentId)
                ->where('deleted_at IS NULL', null, false)->get()->getRowArray();
            if ($original) {
                $data['duplicate_of_id'] = (int) $original['id'];
                $data['duplicate_checked'] = true;
            }
        }
        $check = $this->preconditions($key, $incident, $wo, $data);
        if ($check !== null) {
            return $check;
        }

        $db->transBegin();
        try {
            $event = $this->journal($incidentId, $wo['id'] ?? null, $key, $step['no'], $data);
            $this->applyEffects($key, $incident, $wo, $data);
            if ($db->transStatus() === false) {
                throw new \RuntimeException('Transaction failed.');
            }
            $db->transCommit();
        } catch (\Throwable $e) {
            $db->transRollback();
            log_message('error', "Step {$key} failed: " . $e->getMessage());

            return $this->fail('The step could not be recorded.', 500);
        }
        $this->notify($key, $incident, $wo, $data);

        return $this->ok([
            'message'   => 'Step recorded.',
            'event'     => $event,
            'incident'  => $db->table('incidents')->where('id', $incidentId)->get()->getRowArray(),
            'work_order'=> $wo ? $db->table('work_orders')->where('id', $wo['id'])->get()->getRowArray() : null,
        ], 201);
    }

    /** Validation driven by adjustable settings (levels, location rules, checklist). */
    private function configErrors(string $key, array $incident, array $data, array $input): array
    {
        $e = [];
        if ($key === 'safety' || $key === 'impact') {
            $levels = Settings::get($key === 'safety' ? 'assessment.safety_levels' : 'assessment.impact_levels') ?? [];
            if ($levels && isset($data['level']) && ! in_array($data['level'], $levels, true)) {
                $e['level'] = 'invalid';
            }
            if ($levels && ! isset($data['level'])) {
                $e['level'] = 'required';
            }
        }
        if ($key === 'qualify') {
            $text = $data['confirmed_location'] ?? $incident['location'];
            $lat  = $data['latitude'] ?? $incident['latitude'];
            $lon  = $data['longitude'] ?? $incident['longitude'];
            if (Settings::get('location.require_text') && ($text === null || $text === '')) {
                $e['confirmed_location'] = 'required';
            }
            if (Settings::get('location.require_coordinates') && ($lat === null || $lon === null)) {
                $e['latitude'] = 'required';
            }
        }
        if ($key === 'wmc_validation' && ($data['decision'] ?? '') === 'Approved') {
            $checked = $this->checkedItems($input);
            foreach (Settings::get('validation.checklist') ?? [] as $item) {
                if (! empty($item['required']) && ! in_array($item['id'], $checked, true)) {
                    $e['checklist'] = 'required';
                }
            }
        }
        if ($key === 'closure') {
            if (Settings::get('closure.require_supervisor_validation') && empty($data['supervisor_validation'])) { $e['supervisor_validation'] = 'required'; }
            if (Settings::get('closure.require_customer_satisfaction') && empty($data['customer_satisfaction'])) { $e['customer_satisfaction'] = 'required'; }
            if (Settings::get('closure.require_archiving') && empty($data['archiving_done'])) { $e['archiving_done'] = 'required'; }
        }

        return $e;
    }

    private function checkedItems(array $input): array
    {
        $valid = array_column(Settings::get('validation.checklist') ?? [], 'id');
        $given = is_array($input['checklist'] ?? null) ? $input['checklist'] : [];

        return array_values(array_intersect($given, $valid));
    }

    /** Informative only: looks up the configured matrix (empty by default). The operator still selects the priority. */
    private function matrixSuggestion(int $incidentId): ?string
    {
        $matrix = Settings::get('priority.matrix') ?? [];
        if (! $matrix) {
            return null;
        }
        $lv = fn (string $k) => (function () use ($incidentId, $k) {
            $r = db_connect()->table('workflow_events')->where('incident_id', $incidentId)->where('step_key', $k)->orderBy('id', 'DESC')->get(1)->getRowArray();

            return $r ? (json_decode($r['data'] ?? '{}', true)['level'] ?? null) : null;
        })();
        $s = $lv('safety');
        $i = $lv('impact');

        return ($s && $i) ? ($matrix["$s|$i"] ?? null) : null;
    }

    private function latestId(int $workOrderId, string $key): int
    {
        $row = db_connect()->table('workflow_events')->select('id')->where('work_order_id', $workOrderId)
            ->where('step_key', $key)->orderBy('id', 'DESC')->get(1)->getRowArray();

        return $row ? (int) $row['id'] : 0;
    }

    private function latest(int $workOrderId, string $key): ?array
    {
        $row = db_connect()->table('workflow_events')->where('work_order_id', $workOrderId)
            ->where('step_key', $key)->orderBy('id', 'DESC')->get(1)->getRowArray();

        return $row ? (json_decode($row['data'] ?? '{}', true) ?: []) : null;
    }

    private function isValidated(int $workOrderId): bool
    {
        $v = $this->latest($workOrderId, 'wmc_validation');

        return $v !== null && ($v['decision'] ?? '') === 'Approved';
    }

    private function preconditions(string $key, array $incident, ?array $wo, array $data)
    {
        $db = db_connect();

        if ($wo) {
            // a refusal recorded now: the comment is mandatory
            foreach (Workflow::REJECTION_RULES as $rule) {
                if ($rule['step'] === $key && in_array($data[$rule['field']] ?? null, $rule['values'], true) && trim((string) ($data['comments'] ?? '')) === '') {
                    return $this->fail('A refusal needs a comment: state the reason.', 422, ['comments' => 'required']);
                }
            }
            // an open refusal blocks every step that is not a correction of it
            foreach (Workflow::REJECTION_RULES as $rule) {
                $last = $this->latest((int) $wo['id'], $rule['step']);
                $open = $last !== null && in_array($last[$rule['field']] ?? null, $rule['values'], true);
                if ($open && ! in_array($key, $rule['resolvers'], true)) {
                    return $this->fail("The work was returned at step {$rule['step']}: correct it there first, then continue.", 409, ['returned_at' => $rule['step']]);
                }
            }
        }

        if ($key === 'wmc_validation' && $wo) {
            $previous = $this->latestId((int) $wo['id'], 'wmc_validation');
            if ($previous > 0 && $this->latestId((int) $wo['id'], 'field_report') <= $previous) {
                return $this->fail('The field report must be corrected and saved again (step 19) before a new WMC validation.', 409, ['requires' => 'field_report']);
            }
        }

        if ($key === 'orient' && ! $db->table('exploitation_units')->where('id', $data['target_unit_id'])->where('is_active', 1)->countAllResults()) {
            return $this->fail('Exploitation unit not found.', 422, ['target_unit_id' => 'invalid']);
        }
        if ($key === 'team_designation' && ! $db->table('field_teams')->where('id', $data['team_id'])->countAllResults()) {
            return $this->fail('Field team not found.', 422, ['team_id' => 'invalid']);
        }
        if ($key === 'blockage_resolved') {
            $b = $this->latest((int) $wo['id'], 'blockage');
            if (! $b || empty($b['blocked'])) {
                return $this->fail('There is no active blockage on this work order.', 409);
            }
        }
        if ($key === 'blockage') {
            // Status transition rules are not defined by the documents: only enforced when configured.
            $rules = Settings::get('intervention.transitions') ?? [];
            $to    = ! empty($data['blocked']) ? ($data['status'] ?? 'Blocked') : 'InProgress';
            $from  = $wo['intervention_status'] ?: 'InProgress';
            if ($rules && $from !== $to && ! in_array($to, $rules[$from] ?? [], true)) {
                return $this->fail("Transition {$from} → {$to} is not allowed by the configured rules.", 409, ['status' => 'transition']);
            }
        }
        if ($key === 'wmc_validation' && trim((string) ($data['comments'] ?? '')) === '') {
            // a validation (accepted or rejected) always states its reason
            return $this->fail('The comment is mandatory: state the reason of the decision.', 422, ['comments' => 'required']);
        }
        if ($key === 'execution' && $wo) {
            // a blockage answered "Yes" holds the execution until its resolution is recorded (step 15)
            $b = $this->latest((int) $wo['id'], 'blockage');
            if ($b && ! empty($b['blocked']) && $this->latestId((int) $wo['id'], 'blockage_resolved') <= $this->latestId((int) $wo['id'], 'blockage')) {
                return $this->fail('The work is blocked: record the resolution of the blockage (step 15) first.', 409, ['requires' => 'blockage_resolved']);
            }
        }
        if ($key === 'reference_update' && $wo) {
            $modified = db_connect()->table('work_orders')->select('network_modified')->where('id', (int) $wo['id'])->get()->getRowArray();
            if (empty($modified['network_modified'])) {
                return $this->fail('Not required: the network was not modified at step 21.', 409, ['requires' => 'network_modified']);
            }
        }
        if ($key === 'network_decision' && Settings::get('workflow.enforce_order') && ! $this->isValidated((int) $wo['id'])) {
            return $this->fail('The field report must be validated by WMC (step 20) first.', 409);
        }
        if ($key === 'closure') {
            // Where the network was modified (step 21), the network reference must be updated first (step 23).
            $pending = [];
            foreach ($db->table('work_orders')->select('id, wo_number')->where('incident_id', $incident['id'])->where('network_modified', 1)->where('deleted_at IS NULL', null, false)->get()->getResultArray() as $w) {
                $last = $this->latest((int) $w['id'], 'reference_update');
                if (! in_array($last['update_status'] ?? '', ['Updated', 'Verified'], true)) { $pending[] = $w['wo_number']; }
            }
            if ($pending) {
                return $this->fail('The network reference must be updated (step 23) before closure: ' . implode(', ', $pending), 409, ['reference_update' => 'pending']);
            }
        }
        if ($key === 'closure') {
            // Closing the incident closes all its work orders: each must be finished first (field report saved = Done).
            $open = $db->table('work_orders')->where('incident_id', $incident['id'])
                ->whereNotIn('status', ['Done', 'Closed'])->where('deleted_at IS NULL', null, false)->countAllResults();
            if ($open > 0) {
                return $this->fail('Every work order must be finished (Done) before the incident is closed.', 409, ['work_orders' => 'open']);
            }
        }
        if ($key === 'closure' && Settings::get('closure.require_validated_reports')) {
            $ids = array_column($db->table('work_orders')->select('id')->where('incident_id', $incident['id'])->get()->getResultArray(), 'id');
            if (! $ids) {
                return $this->fail('No work order is linked to this incident.', 409);
            }
            foreach ($ids as $woId) {
                if (! $this->isValidated((int) $woId)) {
                    return $this->fail('Every work order must have a validated field report (step 20).', 409);
                }
            }
        }

        return null;
    }

    private function applyEffects(string $key, array $incident, ?array $wo, array $data): void
    {
        $db   = db_connect();
        $now  = \App\Libraries\Clock::now();
        $inc  = fn (array $set) => $db->table('incidents')->where('id', $incident['id'])->update($set + ['updated_at' => $now]);
        $ord  = fn (array $set) => $db->table('work_orders')->where('id', $wo['id'])->update($set + ['updated_at' => $now]);
        // a refusal moves the work order (on hold or back in progress); a correction puts it back in progress
        if ($wo) {
            foreach (Workflow::REJECTION_RULES as $rule) {
                if ($rule['step'] !== $key) { continue; }
                $refused = in_array($data[$rule['field']] ?? null, $rule['values'], true);
                if ($refused) { $ord(['status' => $rule['status']]); }
                elseif (in_array($key, $rule['resolvers'], true) && in_array($wo['status'] ?? '', ['OnHold', 'Done'], true)) { $ord(['status' => 'InProgress']); }
            }
        }
        $team = function (?int $teamId, string $availability) use ($db, $now) {
            if ($teamId) {
                $db->table('field_teams')->where('id', $teamId)->update(['availability' => $availability, 'updated_at' => $now]);
            }
        };

        switch ($key) {
            case 'qualify':
                // The original reported location (incidents.reported_location) is never overwritten.
                $set = ['current_step' => '4a'];
                foreach (['confirmed_location' => 'location', 'latitude' => 'latitude', 'longitude' => 'longitude',
                          'incident_type' => 'incident_type', 'identified_asset' => 'related_equipment'] as $from => $to) {
                    if (isset($data[$from])) { $set[$to] = $data[$from]; }
                }
                if (isset($data['duplicate_of_id'])) { $set['duplicate_of_id'] = $data['duplicate_of_id']; }
                $inc($set);
                // Géolocalisation (qualification): when no coordinates were entered, compute them from the confirmed place.
                if (! isset($data['latitude']) || ! isset($data['longitude'])) {
                    \App\Libraries\Locator::apply((int) $incident['id']);
                }
                break;
            case 'safety':
                $inc(['current_step' => '4b']);
                break;
            case 'impact':
                $inc(['current_step' => '4c']);
                break;
            case 'priority':
                $inc(['priority' => $data['priority'], 'current_step' => '5']);
                break;
            case 'orient':
                $inc(['target_unit_id' => $data['target_unit_id'], 'status' => 'Assigned', 'current_step' => '6']);
                break;
            case 'team_designation':
                $t = $db->table('field_teams')->where('id', $data['team_id'])->get()->getRowArray();
                $ord([
                    'team_id'     => $data['team_id'],
                    'team_leader' => $data['team_leader'] ?? $t['leader_name'],
                    'status'      => $wo['status'] === 'Created' ? 'Assigned' : $wo['status'],
                ]);
                $team((int) $data['team_id'], 'Assigned');
                break;
            case 'departure':
                if (! empty($data['departure_confirmed'])) {
                    $ord(['status' => 'InProgress', 'intervention_status' => 'InProgress']);
                    $inc(['status' => 'InProgress', 'current_step' => '12']);
                    $team($wo['team_id'] ? (int) $wo['team_id'] : null, 'InIntervention');
                }
                break;
            case 'blockage':
                // a blockage puts the work on hold; without blockage the work goes on
                $ord(! empty($data['blocked'])
                    ? ['intervention_status' => $data['status'] ?? 'Blocked', 'status' => 'OnHold']
                    : ['intervention_status' => 'InProgress', 'status' => 'InProgress']);
                break;
            case 'blockage_resolved':
                $ord(['intervention_status' => 'InProgress', 'status' => 'InProgress']);
                break;
            case 'field_report':
                // a field report returned for correction keeps the work in progress; a saved report is Done
                $ord(in_array($data['report_status'] ?? null, ['Returned for Correction'], true)
                    ? ['status' => 'InProgress']
                    : ['status' => 'Done', 'intervention_status' => null]);
                $team($wo['team_id'] ? (int) $wo['team_id'] : null, 'Available');
                break;
            case 'wmc_validation':
                if ($data['decision'] === 'Approved') {
                    $ord(['status' => 'Done']);
                    $inc(['status' => 'Resolved', 'current_step' => '21']);
                } elseif (in_array($data['decision'], ['Rejected', 'Requires Correction'], true)) {
                    // refused or to correct: the work is not finished until the field report is saved again
                    $ord(['status' => 'InProgress']);
                }
                break;
            case 'network_decision':
                $ord(['network_modified' => ! empty($data['network_modified']) ? 1 : 0]);
                if (! empty($data['network_modified']) && ! $db->table('network_tasks')->where('work_order_id', $wo['id'])->countAllResults()) {
                    $db->table('network_tasks')->insert([
                        'task_number'   => 'TMP-' . bin2hex(random_bytes(6)),
                        'incident_id'   => $incident['id'],
                        'work_order_id' => $wo['id'],
                        'status'        => 'ToProcess',
                        'created_at'    => $now,
                    ]);
                    $taskId = (int) $db->insertID();
                    $number = 'GTR-' . date('Y') . '-' . str_pad((string) $taskId, 6, '0', STR_PAD_LEFT);
                    $db->table('network_tasks')->where('id', $taskId)->update(['task_number' => $number]);
                    $this->journal((int) $incident['id'], (int) $wo['id'], 'gtr_task_created', '22', ['network_task_id' => $taskId]);
                    Notifier::emit('network_task_created', (int) $incident['id'], (int) $wo['id'], $number);
                }
                break;
            case 'closure':
                $inc(['status' => 'Closed', 'current_step' => '25']);
                $db->table('work_orders')->where('incident_id', $incident['id'])->update(['status' => 'Closed', 'updated_at' => $now]);
                break;
            case 'rex':
                $inc(['current_step' => '26']);
                break;
        }
    }

    /** Proposed notifications (recipients are provisional settings). */
    private function notify(string $key, array $incident, ?array $wo, array $data): void
    {
        $ref = $wo['wo_number'] ?? $incident['incident_number'];
        $map = [
            'priority' => 'priority_set', 'orient' => 'incident_oriented', 'team_designation' => 'team_designated',
            'departure' => 'intervention_progress', 'arrival' => 'intervention_progress', 'execution' => 'intervention_progress',
            't1' => 'intervention_progress', 't2' => 'intervention_progress', 'field_report' => 'field_report_submitted',
            'blockage_resolved' => 'blockage_resolved', 'wmc_validation' => 'validation_done', 'closure' => 'incident_closed',
        ];
        if ($key === 'blockage') {
            Notifier::emit(! empty($data['blocked']) ? 'blockage_alert' : 'intervention_progress', (int) $incident['id'], $wo ? (int) $wo['id'] : null, $ref);

            return;
        }
        if (isset($map[$key])) {
            Notifier::emit($map[$key], (int) $incident['id'], $wo ? (int) $wo['id'] : null, $ref);
        }
    }
}

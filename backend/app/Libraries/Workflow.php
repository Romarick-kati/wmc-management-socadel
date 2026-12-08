<?php

namespace App\Libraries;

/**
 * Catalogue of the WMC incident workflow (26 steps).
 *
 * Only values written in the official SOCADEL documents are listed here.
 * Nothing in this file is a numerical formula or an unconfirmed business rule:
 * the priority (P0-P3) is chosen by the WMC Operator (Step 4c), the system does not compute it.
 */
class Workflow
{
    // Step 1 document: phone call, SMS, WhatsApp, e-mail, radio, internal application, customer request, agent report, other authorised channel.
    // Workflow chart also shows a ticketing tool.
    public const CHANNELS   = ['phone', 'sms', 'whatsapp', 'email', 'radio', 'internal_app', 'ticketing_tool', 'customer_request', 'agent_report', 'other'];
    public const SOURCES    = ['customer', 'contact_center', 'ccr', 'exploitation', 'field_team', 'scada', 'agent', 'other'];
    public const PRIORITIES = ['P0', 'P1', 'P2', 'P3'];
    /** Indicative client-impact bands (priority presentation, rule 6): the count is never the only criterion. */
    public const IMPACT_BANDS = ['Faible', 'Modéré', 'Important', 'Très important', 'Majeur'];

    // CDC 3.4 (incidents)
    public const INCIDENT_STATUSES = ['New', 'Assigned', 'InProgress', 'Resolved', 'Closed', 'OnHold'];
    // CDC 5.4 (work orders)
    public const WO_STATUSES = ['Created', 'Assigned', 'InProgress', 'Done', 'OnHold', 'Closed'];
    // Workflow diagram: statuses possible during the intervention
    public const INTERVENTION_STATUSES = ['InProgress', 'Blocked', 'WaitingResource', 'WaitingConsignation', 'WaitingAuthorisation'];
    // CDC 6.3 (teams)
    public const TEAM_AVAILABILITY = ['Available', 'Assigned', 'InIntervention', 'Unavailable'];
    // CDC 8.5 (network reference files)
    public const NETWORK_STATUSES = ['ToProcess', 'InProgress', 'Updated', 'OnHold', 'Closed'];
    // CDC 13.3 (roles)
    public const ROLES = ['administrator', 'wmc_supervisor', 'wmc_operator', 'network_reference_manager', 'team_leader', 'field_technician'];
    // Step 23 (references named in the workflow)
    /**
     * A recorded value that refuses or returns the work (process document). While it is open, only the listed
     * steps can be recorded: the work cannot move forward. A rejection needs a comment.
     */
    public const REJECTION_RULES = [
        ['step' => 'wmc_validation', 'field' => 'decision', 'values' => ['Rejected', 'Requires Correction'], 'resolvers' => ['field_report', 'wmc_validation'], 'status' => 'InProgress'],
        ['step' => 'planning', 'field' => 'permits_authorisations', 'values' => ['Rejected'], 'resolvers' => ['planning'], 'status' => 'OnHold'],
        ['step' => 'execution', 'field' => 'authorisation_status', 'values' => ['Rejected'], 'resolvers' => ['execution'], 'status' => 'OnHold'],
        ['step' => 'execution', 'field' => 'tests_checks', 'values' => ['Failed'], 'resolvers' => ['execution'], 'status' => 'InProgress'],
        ['step' => 'field_report', 'field' => 'report_status', 'values' => ['Returned for Correction'], 'resolvers' => ['field_report'], 'status' => 'InProgress'],
    ];

    /** Pairs of times that must be in order: the end is after the start, on the same day or another day. */
    public const TIME_ORDER = [
        'planning' => [['planned_start', 'planned_end']],
        'field_report' => [['actual_start', 'actual_end']],
    ];

    /**
     * The times of one work order follow the process: planned start, then arrival on site, then the temporary
     * restoration (T1), then the definitive repair (T2). A later time is never before an earlier one.
     */
    public const TIME_CHAIN = [
        ['planning', 'planned_start'],
        ['arrival', 'arrived_at'],
        ['t1', 'restored_at'],
        ['t2', 'completed_at'],
    ];

    /** Returns the field errors when an end time is not after its start time (same as the screen). */
    public static function timeOrderErrors(string $stepKey, array $data): array
    {
        $errors = [];
        foreach (self::TIME_ORDER[$stepKey] ?? [] as [$start, $end]) {
            if (! empty($data[$start]) && ! empty($data[$end]) && strtotime((string) $data[$end]) <= strtotime((string) $data[$start])) {
                $errors[$end] = 'before_start';
            }
        }

        return $errors;
    }

    /** The incident occurrence time (when the fault happened) cannot be after the reception time. */
    public static function incidentTimeErrors(array $data): array
    {
        if (! empty($data['occurred_at']) && ! empty($data['received_at']) && strtotime((string) $data['occurred_at']) > strtotime((string) $data['received_at'])) {
            return ['occurred_at' => 'after_reception'];
        }

        return [];
    }

    public const NETWORK_SYSTEMS = ['sig', 'scada', 'dao', 'technical_data', 'plans_diagrams', 'knowledge_base'];
    // Step 5 (notification means named in the orientation document)
    public const NOTIFICATION_MEANS = ['message', 'phone', 'radio'];

    /**
     * Field types: text | bool | int | dt (datetime) | float | enum (needs 'in') | list (array of enum 'in')
     * 'req' => true makes the field mandatory.
     * 'scope' says if the step is stored on the incident or on a work order.
     * 'requires' lists steps that must already be recorded (order of the official workflow).
     */
    public static function steps(): array
    {
        return [
            // ---- Phase 2 : analyse and prioritise (incident scope)
            'qualify' => ['no' => '3', 'scope' => 'incident', 'requires' => [], 'fields' => [
                'symptoms' => ['t' => 'text'],

                'confirmed_location'       => ['t' => 'text'],
                'latitude'                 => ['t' => 'float'],
                'longitude'                => ['t' => 'float'],
                'incident_type'            => ['t' => 'text'],
                'consolidated_description' => ['t' => 'text'],
                'identified_asset'         => ['t' => 'text'],
                'missing_information_notes'=> ['t' => 'text'],
            ]],
            'safety' => ['no' => '4a', 'scope' => 'incident', 'requires' => ['qualify'], 'fields' => [
                'material_risk' => ['t' => 'text'],
                'environmental_risk' => ['t' => 'text'],

                'level'                => ['t' => 'text'],
                'imminent_danger'      => ['t' => 'enum', 'in' => ['yes', 'no']],
                'danger_people'        => ['t' => 'text'],
                'field_information'    => ['t' => 'text'],
                'consulted_actors'     => ['t' => 'text'],
                'notes'                => ['t' => 'text'],
            ]],
            'impact' => ['no' => '4b', 'scope' => 'incident', 'requires' => ['safety'], 'fields' => [
                'level'                => ['t' => 'text'],
                'extent'               => ['t' => 'text'],
                'service_impact'       => ['t' => 'text'],
                'customers_affected'   => ['t' => 'int'],
                'sensitive_client'     => ['t' => 'text'],
                'customers_band'       => ['t' => 'enum', 'in' => self::IMPACT_BANDS],
                'network_impact'       => ['t' => 'text'],
                'zone_sensitivity'     => ['t' => 'text'],
                'consulted_actors'     => ['t' => 'text'],
                'notes'                => ['t' => 'text'],
            ]],
            'priority' => ['no' => '4c', 'scope' => 'incident', 'requires' => ['safety', 'impact'], 'fields' => [
                'priority'      => ['t' => 'enum', 'in' => self::PRIORITIES, 'req' => true],
                'justification' => ['t' => 'text'],
                'requalification_reason' => ['t' => 'text'],
                'unit_proposed_priority' => ['t' => 'text'],
            ]],
            // ---- Phase 3 : orientation (incident scope)
            'orient' => ['no' => '5', 'scope' => 'incident', 'requires' => ['priority'], 'fields' => [
                'target_unit_id'     => ['t' => 'int', 'req' => true],
                'notification_means' => ['t' => 'enum', 'in' => self::NOTIFICATION_MEANS],
                'notes'              => ['t' => 'text'],
            ]],
            // ---- Phase 3 : prepare and coordinate (work order scope)
            'preparation' => ['no' => '8', 'scope' => 'work_order', 'requires' => [], 'fields' => [
                'competency' => ['t' => 'text'],
                'materials_status' => ['t' => 'text'],

                'competencies_checked' => ['t' => 'bool'],
                'materials_prepared'   => ['t' => 'bool'],
                'resources_validated'  => ['t' => 'bool'],
                'safety_instructions'  => ['t' => 'text'],
                'coordination_notes'   => ['t' => 'text'],
            ]],
            'planning' => ['no' => '9', 'scope' => 'work_order', 'requires' => ['preparation'], 'fields' => [
                'comments' => ['t' => 'text'],
                'planned_start'        => ['t' => 'dt'],
                'planned_end'          => ['t' => 'dt'],
                'permits_authorisations'=> ['t' => 'text'],
                'network_constraints'  => ['t' => 'text'],
                'stakeholder_information' => ['t' => 'text'],
            ]],
            'team_designation' => ['no' => '10', 'scope' => 'work_order', 'requires' => ['planning'], 'fields' => [
                'team_id'        => ['t' => 'int', 'req' => true],
                'team_leader'    => ['t' => 'text'],
                'briefing_notes' => ['t' => 'text'],
            ]],
            'monitoring' => ['no' => '11', 'scope' => 'work_order', 'requires' => ['team_designation'], 'fields' => [
                'follow_up'   => ['t' => 'text', 'req' => true],
                'escalation'  => ['t' => 'text'],
            ]],
            // ---- Phase 4 : execute
            'ccr' => ['no' => '12', 'scope' => 'work_order', 'requires' => ['team_designation'], 'fields' => [
                'manoeuvres'           => ['t' => 'text'],
                'consignation_required'=> ['t' => 'bool'],
                'consignation_done'    => ['t' => 'bool'],
                'agreement_given'      => ['t' => 'bool'],
                'notes'                => ['t' => 'text'],
            ]],
            'departure' => ['no' => '13', 'scope' => 'work_order', 'requires' => ['team_designation'], 'fields' => [
                'departure_confirmation' => ['t' => 'text'],
                'materials_check' => ['t' => 'text'],

                'departure_confirmed' => ['t' => 'bool', 'req' => true],
                'materials_checked'   => ['t' => 'bool'],
                'eta'                 => ['t' => 'dt'],
            ]],
            'arrival' => ['no' => '14', 'scope' => 'work_order', 'requires' => ['departure'], 'fields' => [
                'arrival_status' => ['t' => 'text', 'req' => true],
                'site_safety' => ['t' => 'text'],
                'contact_status' => ['t' => 'text'],

                'arrived_at'     => ['t' => 'dt', 'req' => true],
                'area_secured'   => ['t' => 'bool'],
                'contact_person' => ['t' => 'text'],
            ]],
            'diagnosis' => ['no' => '15', 'scope' => 'work_order', 'requires' => ['arrival'], 'fields' => [
                'diagnosis_result' => ['t' => 'text'],

                'situation_analysis' => ['t' => 'text'],
                'fault_location'     => ['t' => 'text'],
                'tests_measurements' => ['t' => 'text'],
                'estimated_time'     => ['t' => 'text'],
            ]],
            'blockage' => ['no' => '16', 'scope' => 'work_order', 'requires' => ['diagnosis'], 'fields' => [
                'blocked'         => ['t' => 'bool', 'req' => true],
                'status'          => ['t' => 'enum', 'in' => ['Blocked', 'WaitingResource', 'WaitingConsignation', 'WaitingAuthorisation']],
                'reason'          => ['t' => 'text'],
                'responsible'     => ['t' => 'text'],
                'expected_action' => ['t' => 'text'],
                'delay'           => ['t' => 'text'],
                'escalation'      => ['t' => 'text'],
            ]],
            'blockage_resolved' => ['no' => '16a', 'scope' => 'work_order', 'requires' => ['blockage'], 'fields' => [
                'resolution_notes' => ['t' => 'text'],
            ]],
            'execution' => ['no' => '17', 'scope' => 'work_order', 'requires' => ['blockage'], 'fields' => [
                'comments' => ['t' => 'text'],
                'authorisation_status' => ['t' => 'text'],

                'work_done'    => ['t' => 'text', 'req' => true],
                'tests_checks' => ['t' => 'text'],
            ]],
            't1' => ['no' => '18', 'scope' => 'work_order', 'requires' => ['execution'], 'fields' => [
                'restored_at'        => ['t' => 'dt'],
                'restoration_status' => ['t' => 'text'],
                'service_restored'   => ['t' => 'text'],
                'temporary_solution' => ['t' => 'text'],
                'follow_up_needed'   => ['t' => 'text'],
            ]],
            't2' => ['no' => '19', 'scope' => 'work_order', 'requires' => ['execution'], 'fields' => [
                'completed_at'       => ['t' => 'dt'],
                'resolution'         => ['t' => 'text'],
                'final_tests'        => ['t' => 'text'],
                'returned_to_service'=> ['t' => 'bool'],
            ]],
            'field_report' => ['no' => '20', 'scope' => 'work_order', 'requires' => ['execution'], 'fields' => [
                'comments' => ['t' => 'text'],
                'report_status' => ['t' => 'text'],

                'work_summary'        => ['t' => 'text', 'req' => true],
                'actual_start'        => ['t' => 'dt'],
                'actual_end'          => ['t' => 'dt'],
                'attachments_note'    => ['t' => 'text'],
                'team_signature'      => ['t' => 'bool'],
            ]],
            // ---- Phase 5 : validate, update and close
            'wmc_validation' => ['no' => '21', 'scope' => 'work_order', 'requires' => ['field_report'], 'fields' => [
                'decision' => ['t' => 'enum', 'in' => ['Pending Review', 'Approved', 'Rejected', 'Requires Correction'], 'req' => true],
                'comments' => ['t' => 'text'],
            ]],
            // Step 22: was the network modified? "Yes" creates the network task (step 23); "No" goes to closure (step 25).
            'network_decision' => ['no' => '22', 'scope' => 'work_order', 'requires' => ['wmc_validation'], 'fields' => [
                'network_modified' => ['t' => 'bool', 'req' => true],
                'comment' => ['t' => 'text'],
            ]],
            // Step 23: creation of the network reference sheet by the GTR or the competent team.
            'gtr_sheet' => ['no' => '23', 'scope' => 'work_order', 'requires' => ['network_decision'], 'fields' => [
                'location' => ['t' => 'text'],
                'assets' => ['t' => 'text'],
                'modified_data' => ['t' => 'text', 'req' => true],
                'evidence_notes' => ['t' => 'text'],
                'sheet_validated' => ['t' => 'bool', 'req' => true],
            ]],
            // Step 24: update of the reference systems SIG, SCADA and Carto/DAO, with a quality check.
            'reference_update' => ['no' => '24', 'scope' => 'work_order', 'requires' => ['gtr_sheet'], 'fields' => [
                'sig_status' => ['t' => 'enum', 'in' => ['Not updated', 'Updated', 'Not applicable'], 'req' => true],
                'scada_status' => ['t' => 'enum', 'in' => ['Not updated', 'Updated', 'Not applicable'], 'req' => true],
                'dao_status' => ['t' => 'enum', 'in' => ['Not updated', 'Updated', 'Not applicable'], 'req' => true],
                'quality_checked' => ['t' => 'bool', 'req' => true],
                'comments' => ['t' => 'text'],
            ]],
            // Step 25 (work orders): an order can be closed while its incident is still open.
            'wo_closure' => ['no' => '25', 'scope' => 'work_order', 'requires' => ['wmc_validation'], 'fields' => [
                'final_check' => ['t' => 'bool', 'req' => true],
                'comments' => ['t' => 'text'],
            ]],
            // Step 25 (incident): closure once every work order is closed.
            'closure' => ['no' => '25', 'scope' => 'incident', 'requires' => ['wo_closure'], 'fields' => [
                'supervisor_validation' => ['t' => 'bool'],
                'customer_satisfaction' => ['t' => 'text'],
                'archiving_done' => ['t' => 'bool'],
                'comments' => ['t' => 'text'],
            ]],
            // Step 26: MTTR, time per step, backlog, SLA (values to confirm), archived as a snapshot.
            'kpi_archive' => ['no' => '26', 'scope' => 'incident', 'requires' => ['closure'], 'fields' => [
                'comments' => ['t' => 'text'],
            ]],
            // Step 27: experience feedback, when the process requires it.
            'rex' => ['no' => '27', 'scope' => 'incident', 'requires' => ['kpi_archive'], 'fields' => [
                'rex_status' => ['t' => 'text'],
                'causes_analysis' => ['t' => 'text'],
                'corrective_actions' => ['t' => 'text'],
                'lessons_learned' => ['t' => 'text'],
                'good_practices' => ['t' => 'text'],
            ]],
        ];
    }

    /** Which switchable module a step belongs to (see Settings::MODULES). */
    public static function moduleOf(string $key): string
    {
        return match (true) {
            in_array($key, ['qualify', 'safety', 'impact', 'priority'], true) => 'qualification',
            $key === 'orient' => 'orientation',
            in_array($key, ['preparation', 'planning', 'team_designation', 'monitoring'], true) => 'work_orders',
            in_array($key, ['wmc_validation', 'network_decision', 'closure'], true) => 'validation',
            $key === 'rex' => 'rex',
            default => 'execution',
        };
    }

    /** Validate and coerce $input against a step's field specification. */
    public static function sanitize(array $spec, array $input): array
    {
        $data   = [];
        $errors = [];

        foreach ($spec as $name => $f) {
            $raw     = $input[$name] ?? null;
            $isEmpty = $raw === null || $raw === '' || $raw === [];

            if ($isEmpty) {
                if (! empty($f['req'])) {
                    $errors[$name] = 'required';
                }
                continue;
            }

            switch ($f['t']) {
                case 'text':
                    $data[$name] = mb_substr(trim((string) $raw), 0, 5000);
                    break;
                case 'bool':
                    $b = filter_var($raw, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                    if ($b === null) { $errors[$name] = 'invalid'; } else { $data[$name] = $b; }
                    break;
                case 'int':
                    if (filter_var($raw, FILTER_VALIDATE_INT) === false || (int) $raw < 0) { $errors[$name] = 'invalid'; } else { $data[$name] = (int) $raw; }
                    break;
                case 'float':
                    if (! is_numeric($raw)) { $errors[$name] = 'invalid'; } else { $data[$name] = (float) $raw; }
                    break;
                case 'dt':
                    $ts = strtotime((string) $raw);
                    if ($ts === false) { $errors[$name] = 'invalid'; } else { $data[$name] = date('Y-m-d H:i:s', $ts); }
                    break;
                case 'enum':
                    if (! in_array($raw, $f['in'], true)) { $errors[$name] = 'invalid'; } else { $data[$name] = $raw; }
                    break;
            }
        }

        return [$data, $errors];
    }
}

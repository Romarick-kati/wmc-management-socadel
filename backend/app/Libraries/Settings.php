<?php

namespace App\Libraries;

/**
 * Adjustable rules of the platform.
 *
 * Every setting says where it comes from:
 *   confirmed   - written in the official documents
 *   provisional - working value used so the platform can run, NOT an official rule
 *   unresolved  - the documents do not define it; the default is "no rule" (empty / off)
 * When the official rule is confirmed, an administrator edits it in Settings: no code change needed.
 */
class Settings
{
    public const MODULES = [
        'reception', 'qualification', 'orientation', 'work_orders', 'execution', 'validation',
        'network', 'rex', 'attachments', 'reporting', 'maps', 'notifications', 'planning', 'settings',
    ];

    /** Modules that belong to the approved Phase 1 scope (cannot be switched off). */
    public const LOCKED_MODULES = ['reception'];

    /** Modules proposed by the developer, not established by the functional documents. */
    public const PROPOSED_MODULES = ['reporting', 'maps', 'notifications', 'planning'];

    public static function definitions(): array
    {

        return [
            'priority.matrix' => ['type' => 'json', 'status' => 'unresolved', 'group' => 'assessment',
                'source' => 'Workflow step 4c: "predefined matrix" (not supplied). Format: {"<safety level>|<impact level>": "P0..P3"}. Empty = the operator chooses.',
                'default' => (object) []],
            'duplicates.radius_m' => ['type' => 'int', 'status' => 'provisional', 'group' => 'duplicates',
                'source' => 'Duplicate check by coordinates: radius in metres. Provisional until Eneo defines a duplicate.', 'default' => 100],
            'duplicates.window_days' => ['type' => 'int', 'status' => 'provisional', 'group' => 'duplicates',
                'source' => 'Duplicate check: how many days back an open incident is compared. Provisional.', 'default' => 30],
            'travel.road_factor' => ['type' => 'json', 'status' => 'provisional', 'group' => 'travel',
                'source' => 'Road distance = straight-line distance x this factor (streets are not straight). Calibrate with real trips.', 'default' => 1.35],
            'travel.speed_kmh' => ['type' => 'json', 'status' => 'provisional', 'group' => 'travel',
                'source' => 'Average free-flow speed in Douala streets, km/h. Calibrate with real trips.', 'default' => 25],
            'travel.traffic_windows' => ['type' => 'json', 'status' => 'provisional', 'group' => 'travel',
                'source' => 'Speed multiplier by time of day, Douala time. 1.0 = normal; 0.55 = traffic slows the trip to 55% of the normal speed.',
                'default' => [['from' => '06:00', 'to' => '09:00', 'multiplier' => 0.55], ['from' => '16:00', 'to' => '20:00', 'multiplier' => 0.6]]],
            'travel.routing_url' => ['type' => 'text', 'status' => 'provisional', 'group' => 'travel',
                'source' => 'Road-routing server (OSRM) giving the real road distance and free-flow time. Public demo server by default; production should run its own OSRM. Empty = use the estimate only (straight line x road factor).', 'default' => 'https://router.project-osrm.org'],
            'assessment.field_information' => ['type' => 'list', 'status' => 'unresolved', 'group' => 'assessment',
                'source' => 'Proposed sources of field information (not yet defined by Eneo). Can be changed in Settings.',
                'default' => ['On-site observation', 'Customer call', 'Field team report', 'CCR information', 'Other']],
            'assessment.safety_levels' => ['type' => 'list', 'status' => 'unresolved', 'group' => 'assessment',
                'source' => 'Step 4a "niveau de criticité sécurité": form not defined in the documents. Empty = free-text assessment only.',
                'default' => ['Level 1 — Negligible', 'Level 2 — Low', 'Level 3 — Moderate', 'Level 4 — High', 'Level 5 — Critical'] ],
            'assessment.impact_levels' => ['type' => 'list', 'status' => 'unresolved', 'group' => 'assessment',
                'source' => 'Step 4b "niveau de criticité impact": form not defined in the documents. Empty = free-text assessment only.',
                'default' => ['Level 1 — Negligible', 'Level 2 — Low', 'Level 3 — Moderate', 'Level 4 — High', 'Level 5 — Critical'] ],
            'workflow.step_roles' => ['type' => 'json', 'status' => 'confirmed', 'group' => 'workflow',
                'source' => 'Responsibilities per step, set by the administrator. Default: the WMC Operator performs every step until a profile is checked.',
                'default' => self::defaultStepRoles()],
            'workflow.enforce_order' => ['type' => 'bool', 'status' => 'provisional', 'group' => 'workflow',
                'source' => 'The sequence comes from the consolidated chart; blocking out-of-order recording is an implementation choice.',
                'default' => true],
            // SLA targets (step 26): the document asks to measure the SLA but gives no values. Empty = not calculated.
            'sla.targets_hours' => ['type' => 'json', 'status' => 'unresolved', 'group' => 'kpi',
                'source' => 'Process document, step 26: SLA associated with the steps and the priority levels. Values to be confirmed by SOCADEL. Format: {"P0":hours,"P1":hours,"P2":hours,"P3":hours}.',
                'default' => (object) []],
            'intervention.transitions' => ['type' => 'json', 'status' => 'unresolved', 'group' => 'workflow',
                'source' => 'Transition rules between intervention statuses are not defined. Format: {"InProgress":["Blocked",...]}. Empty = unrestricted.',
                'default' => (object) []],
            'validation.checklist' => ['type' => 'json', 'status' => 'unresolved', 'group' => 'validation',
                'source' => 'Step 20: the WMC validation checklist is not defined. Format: [{"id":"x","fr":"…","en":"…","required":true}]. Empty = decision and comment only.',
                'default' => []],
            'closure.require_validated_reports' => ['type' => 'bool', 'status' => 'provisional', 'group' => 'closure',
                'source' => 'Step 24 conditions are not defined; a validated field report before closure is the working default.',
                'default' => true],
            'closure.require_supervisor_validation' => ['type' => 'bool', 'status' => 'unresolved', 'group' => 'closure',
                'source' => 'Step 24 lists "Validation superviseur"; whether it is mandatory is not stated.', 'default' => false],
            'closure.require_customer_satisfaction' => ['type' => 'bool', 'status' => 'unresolved', 'group' => 'closure',
                'source' => 'Step 24 lists "Satisfaction client"; whether it is mandatory is not stated.', 'default' => false],
            'closure.require_archiving' => ['type' => 'bool', 'status' => 'unresolved', 'group' => 'closure',
                'source' => 'Step 24 lists "Archivage documentaire"; whether it is mandatory is not stated.', 'default' => false],
            'location.require_text' => ['type' => 'bool', 'status' => 'unresolved', 'group' => 'location',
                'source' => 'Not confirmed whether a textual location is mandatory. Applied at qualification (step 3), never at reception.',
                'default' => false],
            'location.require_coordinates' => ['type' => 'bool', 'status' => 'unresolved', 'group' => 'location',
                'source' => 'Not confirmed whether coordinates are mandatory. Applied at qualification (step 3), never at reception.',
                'default' => false],
            'attachments.max_files_per_folder' => ['type' => 'int', 'status' => 'provisional', 'group' => 'attachments',
                'source' => 'Maximum number of files in one folder (registration report, or one work order). Set by the administrator.', 'default' => 200, 'max' => 10000],
            'attachments.max_mb_per_folder' => ['type' => 'int', 'status' => 'provisional', 'group' => 'attachments',
                'source' => 'Maximum total size, in megabytes, of one folder. Set by the administrator.', 'default' => 500, 'max' => 100000],
            'attachments.max_size_mb' => ['type' => 'int', 'status' => 'provisional', 'group' => 'attachments',
                'source' => 'Documents mention attachments but give no size limit.', 'default' => 10],
            'attachments.photo_types' => ['type' => 'list', 'status' => 'provisional', 'group' => 'attachments',
                'source' => 'Documents mention photographs but no format list.', 'default' => ['jpg', 'jpeg', 'png', 'webp', 'heic', 'gif', 'bmp', 'tif', 'tiff']],
            'attachments.document_types' => ['type' => 'list', 'status' => 'provisional', 'group' => 'attachments',
                'source' => 'Documents mention attachments but no format list.', 'default' => ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt', 'jpg', 'jpeg', 'png', 'zip', 'rar', '7z', 'ppt', 'pptx', 'odt', 'ods', 'odp', 'dwg', 'dxf', 'kml', 'kmz', 'gpx', 'mp4', 'mov', 'mp3', 'wav', 'msg', 'eml']],
            'notifications.rules' => ['type' => 'json', 'status' => 'provisional', 'group' => 'notifications',
                'source' => 'Notifications are not described in the documents; recipients per event are provisional.',
                'default' => [
                    'incident_registered'   => ['wmc_operator', 'wmc_supervisor'],
                    'priority_set'          => ['wmc_supervisor'],
                    'incident_oriented'     => ['wmc_operator'],
                    'work_order_created'    => ['wmc_operator'],
                    'team_designated'       => ['team_leader', 'wmc_operator'],
                    'intervention_progress' => ['wmc_operator', 'wmc_supervisor'],
                    'blockage_alert'        => ['wmc_operator', 'wmc_supervisor', 'team_leader'],
                    'blockage_resolved'     => ['wmc_operator', 'wmc_supervisor', 'team_leader'],
                    'field_report_submitted'=> ['wmc_operator', 'wmc_supervisor'],
                    'validation_done'       => ['wmc_supervisor', 'team_leader'],
                    'network_task_created'  => ['network_reference_manager'],
                    'network_task_updated'  => ['wmc_operator'],
                    'incident_closed'       => ['wmc_supervisor', 'wmc_operator'],
                    'access_requested'      => ['administrator'],
                ]],
            'planning.conflict_check' => ['type' => 'bool', 'status' => 'provisional', 'group' => 'planning',
                'source' => 'Proposed check: warn when one team has overlapping planned slots.', 'default' => true],
        ];
    }

    /** Default responsibilities: the WMC Operator performs every step. */
    public static function defaultStepRoles(): array
    {
        $out = [];
        foreach (array_keys(Workflow::steps()) as $st) {
            $out[$st] = ['wmc_operator'];
        }

        return $out;
    }

    private static array $cache = [];

    public static function get(string $key)
    {
        if (array_key_exists($key, self::$cache)) {
            return self::$cache[$key];
        }
        $def = self::definitions()[$key] ?? null;
        if ($def === null) {
            return null;
        }
        $row = db_connect()->table('wmc_settings')->where('setting_key', $key)->get()->getRowArray();
        $val = $row && $row['value'] !== null ? json_decode($row['value'], true) : null;
        if ($row === null || ($val === null && $def['type'] !== 'json')) {
            $val = $def['default'];
        }
        if ($def['type'] === 'json' && is_object($val)) {
            $val = (array) $val;
        }
        if ($def['type'] === 'json' && $val === null) {
            $val = is_object($def['default']) ? [] : $def['default'];
        }

        return self::$cache[$key] = $val;
    }

    /** Validate and store a value. Returns an error string or null. */
    public static function set(string $key, $value, ?int $userId): ?string
    {
        $def = self::definitions()[$key] ?? null;
        if ($def === null) {
            return 'unknown';
        }
        switch ($def['type']) {
            case 'bool':
                $value = filter_var($value, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
                if ($value === null) { return 'invalid'; }
                break;
            case 'int':
                $max = $def['max'] ?? 100; // a setting may allow a larger range
                if (filter_var($value, FILTER_VALIDATE_INT) === false || (int) $value < 1 || (int) $value > $max) { return 'invalid'; }
                $value = (int) $value;
                break;
            case 'list':
                if (! is_array($value)) { return 'invalid'; }
                $value = array_values(array_filter(array_map(fn ($v) => trim((string) $v), $value), fn ($v) => $v !== ''));
                break;
            case 'json':
                if (! is_array($value)) { return 'invalid'; }
                break;
            case 'text':
                if (! is_string($value)) { return 'invalid'; }
                $value = trim($value);
                if (strlen($value) > 200) { return 'invalid'; }
                if ($value !== '' && ! preg_match('#^https?://#i', $value)) { return 'invalid'; }
                break;
        }
        if ($key === 'workflow.step_roles') {
            $steps = array_keys(Workflow::steps());
            $clean = [];
            foreach ($steps as $st) {
                $roles = array_values(array_unique(array_filter((array) ($value[$st] ?? []))));
                if (! $roles) { $roles = ['wmc_operator']; }
                if (array_diff($roles, Workflow::ROLES) || in_array('administrator', $roles, true)) { return 'invalid'; }
                $clean[$st] = $roles;
            }
            $value = $clean;
        }
        if ($key === 'priority.matrix') {
            foreach ($value as $k => $p) {
                if (! in_array($p, Workflow::PRIORITIES, true) || ! str_contains((string) $k, '|')) { return 'invalid'; }
            }
        }
        if ($key === 'validation.checklist') {
            foreach ($value as $i) {
                if (! is_array($i) || empty($i['id']) || ! preg_match('/^[a-z0-9_]{1,40}$/', (string) $i['id']) || empty($i['fr']) || empty($i['en'])) { return 'invalid'; }
            }
        }
        if ($key === 'notifications.rules') {
            foreach ($value as $ev => $roles) {
                if (! is_array($roles) || array_diff($roles, Workflow::ROLES)) { return 'invalid'; }
            }
        }

        db_connect()->query(
            'INSERT INTO wmc_settings (setting_key, value, updated_by, updated_at) VALUES (?,?,?,?)
             ON DUPLICATE KEY UPDATE value = VALUES(value), updated_by = VALUES(updated_by), updated_at = VALUES(updated_at)',
            [$key, json_encode($value, JSON_UNESCAPED_UNICODE), $userId, \App\Libraries\Clock::now()]
        );
        unset(self::$cache[$key]);

        return null;
    }

    /** All settings with their metadata (administrator view). */
    public static function all(): array
    {
        $rows = array_column(db_connect()->table('wmc_settings')->get()->getResultArray(), null, 'setting_key');
        $out  = [];
        foreach (self::definitions() as $key => $d) {
            $out[] = [
                'key' => $key, 'type' => $d['type'], 'status' => $d['status'], 'group' => $d['group'], 'source' => $d['source'],
                'value' => self::get($key), 'default' => $d['default'],
                'customised' => isset($rows[$key]),
                'updated_at' => $rows[$key]['updated_at'] ?? null,
            ];
        }

        return $out;
    }
}

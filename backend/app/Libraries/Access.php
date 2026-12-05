<?php

namespace App\Libraries;

/**
 * Role rules, fixed by the documents (CDC §13.3 profiles, §13.4 "each user only accesses
 * the functions of his role", process and qualification RACI tables).
 *
 * These rules are NOT editable from the interface: user and permission management is outside
 * the approved scope. Items marked PROVISIONAL are not assigned to a profile by the documents
 * and must be confirmed by Eneo.
 */
class Access
{
    public const ROLE_OPERATOR   = 'wmc_operator';
    public const ROLE_SUPERVISOR = 'wmc_supervisor';
    public const ROLE_LEADER     = 'team_leader';
    public const ROLE_TECH       = 'field_technician';
    public const ROLE_NETWORK    = 'network_reference_manager';
    public const ROLE_ADMIN      = 'administrator';

    /** Which profile may perform each workflow step (write actions). */
    public const STEP_ROLES = [
        // Phase 1 and 2 : WMC Operator (RACI: "Opérateur WMC" = R)
        'qualify' => [self::ROLE_OPERATOR], 'safety' => [self::ROLE_OPERATOR],
        'impact' => [self::ROLE_OPERATOR], 'priority' => [self::ROLE_OPERATOR],
        // Phase 3 : orientation and work order creation (WMC = R, documented)
        'orient' => [self::ROLE_OPERATOR],
        // PROVISIONAL: Exploitation Technique and CCR have no profile in CDC §13.3
        'preparation' => [self::ROLE_SUPERVISOR], 'planning' => [self::ROLE_SUPERVISOR],
        'team_designation' => [self::ROLE_SUPERVISOR], 'monitoring' => [self::ROLE_SUPERVISOR],
        'ccr' => [self::ROLE_SUPERVISOR],
        // Phase 4 : field team (chef d'équipe and technicien terrain)
        'departure' => [self::ROLE_LEADER, self::ROLE_TECH], 'arrival' => [self::ROLE_LEADER, self::ROLE_TECH],
        'diagnosis' => [self::ROLE_LEADER, self::ROLE_TECH], 'blockage' => [self::ROLE_LEADER, self::ROLE_TECH],
        'blockage_resolved' => [self::ROLE_LEADER, self::ROLE_TECH], 'execution' => [self::ROLE_LEADER, self::ROLE_TECH],
        't1' => [self::ROLE_LEADER, self::ROLE_TECH], 't2' => [self::ROLE_LEADER, self::ROLE_TECH],
        'field_report' => [self::ROLE_LEADER, self::ROLE_TECH],
        // Phase 5 : WMC validates the report (step 20, WMC = R); step 21 WMC lane (provisional for supervisor too)
        'wmc_validation' => [self::ROLE_OPERATOR, self::ROLE_SUPERVISOR],
        'network_decision' => [self::ROLE_OPERATOR, self::ROLE_SUPERVISOR],
        // Closure, KPI and REX: WMC Supervisor and performance function (process document, step 24-26)
        'closure' => [self::ROLE_SUPERVISOR], 'rex' => [self::ROLE_SUPERVISOR],
    ];

    /** Which profiles may use each module. Modules are not switched off in this version. */
    public const MODULE_ROLES = [
        'reception' => [self::ROLE_OPERATOR],
        'qualification' => [self::ROLE_OPERATOR],
        'orientation' => [self::ROLE_OPERATOR],
        'work_orders' => [self::ROLE_OPERATOR, self::ROLE_SUPERVISOR, self::ROLE_LEADER, self::ROLE_TECH],
        'execution' => [self::ROLE_LEADER, self::ROLE_TECH],
        'validation' => [self::ROLE_OPERATOR, self::ROLE_SUPERVISOR],
        'network' => [self::ROLE_NETWORK, self::ROLE_OPERATOR],
        'rex' => [self::ROLE_SUPERVISOR],
        'attachments' => [self::ROLE_OPERATOR, self::ROLE_SUPERVISOR, self::ROLE_LEADER, self::ROLE_TECH, self::ROLE_NETWORK],
        'reporting' => [self::ROLE_SUPERVISOR],
        'maps' => [self::ROLE_OPERATOR, self::ROLE_SUPERVISOR],
        'notifications' => [self::ROLE_OPERATOR, self::ROLE_SUPERVISOR, self::ROLE_LEADER, self::ROLE_TECH, self::ROLE_NETWORK],
        'planning' => [self::ROLE_OPERATOR, self::ROLE_SUPERVISOR, self::ROLE_LEADER],
        'settings' => [self::ROLE_ADMIN],
        'trash' => [self::ROLE_ADMIN, self::ROLE_OPERATOR],
    ];

    public static function moduleEnabled(string $module): bool
    {
        return true; // modules are not switched off in this version
    }

    public static function roleAllowed(string $module): bool
    {
        $user = Auth::user();

        return $user !== null && in_array($user['role'], self::MODULE_ROLES[$module] ?? [], true);
    }

    /** null when allowed, otherwise a 403 response. */
    public static function deny(string $module)
    {
        if (! self::roleAllowed($module)) {
            return service('response')->setStatusCode(403)->setJSON([
                'message' => 'Your role cannot perform this action.', 'code' => 'forbidden', 'errors' => (object) [],
            ]);
        }

        return null;
    }

    /** Profiles allowed for a step: the administrator's delegation, else the operator. */
    public static function stepRoles(string $key): array
    {
        $map = Settings::get('workflow.step_roles') ?? [];

        return $map[$key] ?? [self::ROLE_OPERATOR];
    }

    public static function denyStep(string $key)
    {
        $user = Auth::user();
        if (! $user || ! in_array($user['role'], self::stepRoles($key), true)) {
            return service('response')->setStatusCode(403)->setJSON([
                'message' => 'Your role cannot perform this step.', 'code' => 'forbidden', 'errors' => (object) [],
            ]);
        }

        return null;
    }
}

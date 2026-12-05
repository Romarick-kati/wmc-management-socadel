<?php

namespace App\Controllers;

use App\Libraries\Access;
use App\Libraries\Auth;
use App\Libraries\Settings;
use App\Libraries\Workflow;

class SettingsController extends ApiController
{
    /** Everything the interface needs to adapt itself (any signed-in user). */
    public function config()
    {
        $user    = Auth::user();
        $enabled = [];
        $allowed = [];
        // Every operational profile SEES all operational screens (one dashboard for the whole process).
        // What each profile may DO is still enforced by the server (Access::STEP_ROLES / MODULE_ROLES).
        // Administration screens (settings, trash) are for the administrator only.
        $admin = $user['role'] === 'administrator';
        foreach (Settings::MODULES as $m) {
            $enabled[$m] = true;
            $allowed[$m] = $m === 'settings' ? $admin : ! $admin;
        }
        $allowed['trash'] = true; // the archive: administrator and operator
        {
        }

        return $this->ok([
            'modules'          => $enabled,
            'allowed'          => $allowed,
            'proposed_modules' => Settings::PROPOSED_MODULES,
            'locked_modules'   => Settings::LOCKED_MODULES,
            'safety_levels'    => Settings::get('assessment.safety_levels'),
            'impact_levels'    => Settings::get('assessment.impact_levels'),
            'field_information' => Settings::get('assessment.field_information'),
            'priority_matrix'  => Settings::get('priority.matrix'),
            'checklist'        => Settings::get('validation.checklist'),
            'location'         => ['require_text' => Settings::get('location.require_text'), 'require_coordinates' => Settings::get('location.require_coordinates')],
            'closure'          => [
                'require_validated_reports' => Settings::get('closure.require_validated_reports'),
                'require_supervisor_validation' => Settings::get('closure.require_supervisor_validation'),
                'require_customer_satisfaction' => Settings::get('closure.require_customer_satisfaction'),
                'require_archiving' => Settings::get('closure.require_archiving'),
            ],
            'attachments'      => ['max_size_mb' => Settings::get('attachments.max_size_mb'), 'max_files_per_folder' => Settings::get('attachments.max_files_per_folder'), 'max_mb_per_folder' => Settings::get('attachments.max_mb_per_folder'), 'photo_types' => Settings::get('attachments.photo_types'), 'document_types' => Settings::get('attachments.document_types')],
            'roles'            => Workflow::ROLES,
            'step_roles'       => Settings::get('workflow.step_roles'),
            'role'             => $user['role'],
        ]);
    }

    public function index()
    {
        if ($deny = Access::deny('settings')) { return $deny; }

        return $this->ok(['data' => Settings::all(), 'modules' => Settings::MODULES, 'roles' => Workflow::ROLES]);
    }

    public function update($key = null)
    {
        if ($deny = Access::deny('settings')) { return $deny; }
        if (Auth::user()['role'] !== 'administrator') {
            return $this->fail('Only an administrator can change the rules.', 403);
        }
        $in = $this->input();
        if (! array_key_exists('value', $in)) {
            return $this->fail('value is required.', 422, ['value' => 'required']);
        }
        $err = Settings::set((string) $key, $in['value'], Auth::id());
        if ($err === 'unknown') { return $this->fail('Unknown setting.', 404); }
        if ($err) { return $this->fail('Invalid value for this setting.', 422, ['value' => $err]); }

        return $this->ok(['message' => 'Saved.', 'value' => Settings::get((string) $key)]);
    }
}

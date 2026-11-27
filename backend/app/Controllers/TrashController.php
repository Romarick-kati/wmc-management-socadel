<?php

namespace App\Controllers;

use App\Libraries\Auth;
use App\Libraries\Guard;

/** Deletion of incidents and work orders (archive) and of unused reference data. */
class TrashController extends ApiController
{
    private function reason(array $in): ?string
    {
        $r = trim((string) ($in['reason'] ?? ''));

        return mb_strlen($r) >= 5 ? mb_substr($r, 0, 500) : null;
    }

    /** Archive an incident (admin only). Its work orders are archived with it. */
    public function deleteIncident($id = null)
    {
        if ($deny = Guard::roles(['administrator', 'wmc_operator'])) { return $deny; }
        $in     = $this->input();
        $reason = $this->reason($in);
        if (! $reason) { return $this->fail('A reason of at least 5 characters is required.', 422, ['reason' => 'required']); }

        $db  = db_connect();
        $inc = $db->table('incidents')->where('id', (int) $id)->where('deleted_at IS NULL', null, false)->get()->getRowArray();
        if (! $inc) { return $this->fail('Incident not found.', 404); }

        $now = \App\Libraries\Clock::now();
        $db->transBegin();
        $db->table('incidents')->where('id', $inc['id'])->update(['deleted_at' => $now, 'deleted_by' => Auth::id(), 'deleted_reason' => $reason]);
        $db->table('work_orders')->where('incident_id', $inc['id'])->where('deleted_at IS NULL', null, false)
            ->update(['deleted_at' => $now, 'deleted_by' => Auth::id(), 'deleted_reason' => 'AUTO:incident:' . $inc['incident_number']]);
        $this->journal((int) $inc['id'], null, 'archived', '0', ['reason' => $reason]);
        $db->transCommit();

        return $this->ok(['message' => 'Incident archived. It can be restored from the trash.']);
    }

    public function deleteWorkOrder($id = null)
    {
        if ($deny = Guard::roles(['administrator', 'wmc_operator'])) { return $deny; }
        $reason = $this->reason($this->input());
        if (! $reason) { return $this->fail('A reason of at least 5 characters is required.', 422, ['reason' => 'required']); }

        $db = db_connect();
        $wo = $db->table('work_orders')->where('id', (int) $id)->where('deleted_at IS NULL', null, false)->get()->getRowArray();
        if (! $wo) { return $this->fail('Work order not found.', 404); }
        $db->table('work_orders')->where('id', $wo['id'])->update(['deleted_at' => \App\Libraries\Clock::now(), 'deleted_by' => Auth::id(), 'deleted_reason' => $reason]);
        $this->journal((int) $wo['incident_id'], (int) $wo['id'], 'archived', '0', ['reason' => $reason, 'wo_number' => $wo['wo_number']]);

        return $this->ok(['message' => 'Work order archived.']);
    }

    /** Permanent removal of an exploitation unit: refused while an incident still refers to it. */
    public function deleteUnit($id = null)
    {
        if ($deny = Guard::roles(['administrator'])) { return $deny; }
        $db = db_connect();
        if (! $db->table('exploitation_units')->where('id', (int) $id)->countAllResults()) { return $this->fail('Unit not found.', 404); }
        if ($db->table('incidents')->where('target_unit_id', (int) $id)->countAllResults() > 0) {
            return $this->fail('This unit is used by incidents. Deactivate it instead.', 409);
        }
        $db->table('exploitation_units')->where('id', (int) $id)->delete();

        return $this->ok(['message' => 'Deleted.']);
    }

    public function deleteTeam($id = null)
    {
        if ($deny = Guard::roles(['administrator'])) { return $deny; }
        $db = db_connect();
        if (! $db->table('field_teams')->where('id', (int) $id)->countAllResults()) { return $this->fail('Team not found.', 404); }
        if ($db->table('work_orders')->where('team_id', (int) $id)->countAllResults() > 0) {
            return $this->fail('This team is assigned to work orders. Set it unavailable instead.', 409);
        }
        $db->table('field_teams')->where('id', (int) $id)->delete();

        return $this->ok(['message' => 'Deleted.']);
    }

    /** Attachments: permanent (file and record). Operators, supervisors and administrators. */
    public function deleteAttachment($id = null)
    {
        if ($deny = Guard::roles(['administrator', 'wmc_operator', 'wmc_supervisor'])) { return $deny; }
        $db = db_connect();
        $a  = $db->table('attachments')->where('id', (int) $id)->get()->getRowArray();
        if (! $a) { return $this->fail('Attachment not found.', 404); }

        $path = WRITEPATH . 'uploads/attachments/' . $a['stored_name'];
        if (is_file($path)) { @unlink($path); }
        $db->table('attachments')->where('id', $a['id'])->delete();
        $this->journal((int) $a['incident_id'], $a['work_order_id'] ? (int) $a['work_order_id'] : null, 'attachment_deleted', '0', ['name' => $a['original_name']]);

        return $this->ok(['message' => 'Deleted.']);
    }
}

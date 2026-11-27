<?php

namespace App\Controllers;

use App\Libraries\Auth;
use App\Libraries\Guard;
use App\Libraries\Notifier;
use App\Libraries\Settings;
use App\Libraries\Workflow;

/**
 * "Request the right": a profile that is refused a step asks the administrator to allow it.
 * The administrator approves (the profile is added to that step's responsibilities) or rejects.
 */
class AccessRequestController extends ApiController
{
    private function row(array $r): array
    {
        $r['id'] = (int) $r['id'];
        return $r;
    }

    /** Administrator: all pending requests. Others: their own requests. */
    public function index()
    {
        $b = db_connect()->table('access_requests r')
            ->select('r.*, u.full_name, u.role AS user_role')
            ->join('users u', 'u.id = r.user_id');
        if (Auth::user()['role'] === 'administrator') {
            $b->where('r.status', 'pending');
        } else {
            $b->where('r.user_id', Auth::id());
        }
        $rows = $b->orderBy('r.id', 'DESC')->limit(100)->get()->getResultArray();

        return $this->ok(['data' => array_map(fn ($r) => $this->row($r), $rows)]);
    }

    public function create()
    {
        $step = (string) ($this->input()['step_key'] ?? '');
        if (! isset(Workflow::steps()[$step])) {
            return $this->fail('Unknown step.', 422, ['step_key' => 'invalid']);
        }
        if (in_array(Auth::user()['role'], Settings::get('workflow.step_roles')[$step] ?? [], true)) {
            return $this->fail('Your profile already has this step.', 409);
        }
        $db = db_connect();
        $open = $db->table('access_requests')->where(['user_id' => Auth::id(), 'step_key' => $step, 'status' => 'pending'])->countAllResults();
        if ($open) {
            return $this->fail('A request for this step is already waiting for the administrator.', 409);
        }
        $db->table('access_requests')->insert([
            'user_id' => Auth::id(), 'step_key' => $step, 'status' => 'pending', 'created_at' => \App\Libraries\Clock::now(),
        ]);
        $id = (int) $db->insertID();
        Notifier::emit('access_requested', null, null, Auth::user()['full_name'] . ' — ' . $step);

        return $this->ok(['message' => 'Request sent to the administrator.', 'id' => $id], 201);
    }

    public function approve($id = null)
    {
        if ($deny = Guard::roles(['administrator'])) { return $deny; }
        $db  = db_connect();
        $req = $db->table('access_requests')->where('id', (int) $id)->where('status', 'pending')->get()->getRowArray();
        if (! $req) { return $this->fail('Request not found.', 404); }
        $role = $db->table('users')->select('role')->where('id', $req['user_id'])->get()->getRowArray()['role'];
        $map  = Settings::get('workflow.step_roles') ?? [];
        $list = $map[$req['step_key']] ?? ['wmc_operator'];
        if (! in_array($role, $list, true)) { $list[] = $role; }
        $map[$req['step_key']] = $list;
        if (Settings::set('workflow.step_roles', $map, Auth::id()) !== null) {
            return $this->fail('Could not save the responsibility.', 500);
        }
        $db->table('access_requests')->where('id', $req['id'])->update(['status' => 'approved', 'decided_by' => Auth::id(), 'decided_at' => \App\Libraries\Clock::now()]);

        return $this->ok(['message' => 'Approved.']);
    }

    public function reject($id = null)
    {
        if ($deny = Guard::roles(['administrator'])) { return $deny; }
        db_connect()->table('access_requests')->where('id', (int) $id)->where('status', 'pending')
            ->update(['status' => 'rejected', 'decided_by' => Auth::id(), 'decided_at' => \App\Libraries\Clock::now()]);

        return $this->ok(['message' => 'Rejected.']);
    }
}

<?php

namespace App\Controllers;

use App\Libraries\Access;
use App\Libraries\Notifier;
use App\Libraries\Workflow;
use App\Models\NetworkTaskModel;

/** Steps 22-23 : GTR task and update of the network references (only when the network was modified). */
class NetworkTaskController extends ApiController
{
    public function index()
    {
        $b = db_connect()->table('network_tasks n')
            ->select('n.*, i.incident_number, w.wo_number')
            ->join('incidents i', 'i.id = n.incident_id')
            ->join('work_orders w', 'w.id = n.work_order_id')
            ->where('i.deleted_at IS NULL', null, false)->where('w.deleted_at IS NULL', null, false);
        $s = $this->request->getGet('status');
        if ($s) { $b->where('n.status', $s); }

        $rows = $b->orderBy('n.id', 'DESC')->limit(200)->get()->getResultArray();
        foreach ($rows as &$r) { $r['systems_updated'] = $r['systems_updated'] ? json_decode($r['systems_updated'], true) : []; }

        return $this->ok(['data' => $rows]);
    }

    public function update($id = null)
    {
        if ($deny = Access::deny('network')) { return $deny; }
        $m    = new NetworkTaskModel();
        $task = $m->find((int) $id);
        if (! $task) { return $this->fail('Task not found.', 404); }

        $in = $this->input();
        [$d, $e] = Workflow::sanitize([
            'status'            => ['t' => 'enum', 'in' => Workflow::NETWORK_STATUSES],
            'modification_type' => ['t' => 'text'],
            'description'       => ['t' => 'text'],
            'equipment'         => ['t' => 'text'],
            'assigned_to'       => ['t' => 'text'],
            'notes'             => ['t' => 'text'],
        ], $in);

        if (isset($in['systems_updated'])) {
            $list = is_array($in['systems_updated']) ? $in['systems_updated'] : [];
            if (array_diff($list, Workflow::NETWORK_SYSTEMS)) { $e['systems_updated'] = 'invalid'; }
            else { $d['systems_updated'] = json_encode(array_values($list)); }
        }
        if ($e) { return $this->fail('Invalid values.', 422, $e); }

        $d['updated_at'] = \App\Libraries\Clock::now();
        if (($d['status'] ?? '') === 'Closed') { $d['closed_at'] = $d['updated_at']; }
        $m->update((int) $id, $d);
        $this->journal((int) $task['incident_id'], (int) $task['work_order_id'], 'network_update', '23', $d);

        Notifier::emit('network_task_updated', (int) $task['incident_id'], (int) $task['work_order_id'], $task['task_number']);
        $row = $m->find((int) $id);
        $row['systems_updated'] = $row['systems_updated'] ? json_decode($row['systems_updated'], true) : [];

        return $this->ok(['task' => $row]);
    }
}

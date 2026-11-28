<?php

namespace App\Controllers;

use App\Libraries\Access;
use App\Libraries\Auth;
use App\Libraries\Guard;

/**
 * Administrator tools:
 *  - trash (archived incidents and work orders, restorable)
 *  - read-only database viewer (allow-listed tables; secrets never shown)
 */
class AdminController extends ApiController
{
    /** Tables the viewer may show, with the columns hidden from it. */
    private const TABLES = [
        'incidents', 'work_orders', 'workflow_events', 'attachments', 'network_tasks',
        'exploitation_units', 'field_teams', 'notifications', 'notification_reads', 'wmc_settings', 'users',
    ];
    private const HIDDEN = [
        'users' => ['password_hash', 'api_token_hash', 'token_expires_at'],
    ];

    public function trash()
    {
        if ($deny = Guard::roles(['administrator', 'wmc_operator'])) { return $deny; }
        $db = db_connect();
        $incidents = $db->table('incidents i')->select('i.id, i.incident_number, i.location, i.status, i.priority, i.deleted_at, i.deleted_reason, u.full_name AS deleted_by_name')
            ->join('users u', 'u.id = i.deleted_by', 'left')->where('i.deleted_at IS NOT NULL', null, false)->orderBy('i.deleted_at', 'DESC')->get()->getResultArray();
        $wos = $db->table('work_orders w')->select('w.id, w.wo_number, w.incident_id, w.intervention_type, w.status, w.deleted_at, w.deleted_reason, u.full_name AS deleted_by_name')
            ->join('users u', 'u.id = w.deleted_by', 'left')->where('w.deleted_at IS NOT NULL', null, false)->orderBy('w.deleted_at', 'DESC')->get()->getResultArray();

        $cast = fn (array $r) => array_map(fn ($x) => array_merge($x, ['id' => (int) $x['id']] + (isset($x['incident_id']) ? ['incident_id' => (int) $x['incident_id']] : [])), $r);

        return $this->ok(['incidents' => $cast($incidents), 'work_orders' => $cast($wos)]);
    }

    public function restoreIncident($id = null)
    {
        if ($deny = Guard::roles(['administrator', 'wmc_operator'])) { return $deny; }
        $db = db_connect();
        $row = $db->table('incidents')->where('id', (int) $id)->where('deleted_at IS NOT NULL', null, false)->get()->getRowArray();
        if (! $row) { return $this->fail('Archived incident not found.', 404); }
        $db->table('incidents')->where('id', $row['id'])->update(['deleted_at' => null, 'deleted_by' => null, 'deleted_reason' => null, 'updated_at' => \App\Libraries\Clock::now()]);
        $this->journal((int) $row['id'], null, 'restored', '0', ['target' => 'incident']);

        return $this->ok(['message' => 'Restored.']);
    }

    public function restoreWorkOrder($id = null)
    {
        if ($deny = Guard::roles(['administrator', 'wmc_operator'])) { return $deny; }
        $db = db_connect();
        $row = $db->table('work_orders')->where('id', (int) $id)->where('deleted_at IS NOT NULL', null, false)->get()->getRowArray();
        if (! $row) { return $this->fail('Archived work order not found.', 404); }
        $parent = $db->table('incidents')->where('id', $row['incident_id'])->where('deleted_at IS NULL', null, false)->countAllResults();
        if (! $parent) { return $this->fail('Restore the incident first.', 409); }
        $db->table('work_orders')->where('id', $row['id'])->update(['deleted_at' => null, 'deleted_by' => null, 'deleted_reason' => null, 'updated_at' => \App\Libraries\Clock::now()]);
        $this->journal((int) $row['incident_id'], (int) $row['id'], 'restored', '0', ['target' => 'work_order']);

        return $this->ok(['message' => 'Restored.']);
    }

    public function dbTables()
    {
        if ($deny = Guard::roles(['administrator'])) { return $deny; }
        $db  = db_connect();
        $out = [];
        foreach (self::TABLES as $t) {
            $out[] = ['name' => $t, 'rows' => (int) $db->table($t)->countAllResults(), 'columns' => $this->columns($t)];
        }

        return $this->ok(['data' => $out]);
    }

    public function dbRows($table = null)
    {
        if ($deny = Guard::roles(['administrator'])) { return $deny; }
        $table = (string) $table;
        if (! in_array($table, self::TABLES, true)) { return $this->fail('Table not available.', 404); }

        $db      = db_connect();
        $cols    = $this->columns($table);
        $page    = max(1, (int) $this->request->getGet('page'));
        $perPage = 25;
        $q       = trim((string) $this->request->getGet('q'));
        $order   = in_array('id', $cols, true) ? 'id' : $cols[0];
        $dir     = strtolower((string) $this->request->getGet('dir')) === 'asc' ? 'ASC' : 'DESC';
        $sort    = (string) $this->request->getGet('sort');
        if (in_array($sort, $cols, true)) { $order = $sort; }

        $b = $db->table($table)->select(implode(',', array_map(fn ($c) => $db->escapeIdentifiers($c), $cols)));
        if ($q !== '') {
            $b->groupStart();
            foreach ($cols as $i => $c) {
                $i === 0 ? $b->like($c, $q) : $b->orLike($c, $q);
            }
            $b->groupEnd();
        }
        $total = (clone $b)->countAllResults(false);
        $rows  = $b->orderBy($order, $dir)->limit($perPage, ($page - 1) * $perPage)->get()->getResultArray();

        return $this->ok([
            'table' => $table, 'columns' => $cols, 'rows' => $rows,
            'meta' => ['page' => $page, 'per_page' => $perPage, 'total' => $total, 'pages' => max(1, (int) ceil($total / $perPage))],
            'sort' => $order, 'dir' => strtolower($dir),
        ]);
    }

    /** Columns of a table minus the hidden secrets. */
    private function columns(string $table): array
    {
        $cols = array_map(fn ($f) => $f->name, db_connect()->getFieldData($table));

        return array_values(array_diff($cols, self::HIDDEN[$table] ?? []));
    }

    /** Archive detail with the incidents it duplicates (and the one it duplicates), for comparison. */
    public function archivedIncident($id = null)
    {
        if ($deny = Guard::roles(['administrator', 'wmc_operator'])) { return $deny; }
        $db = db_connect();
        $cols = 'i.id, i.incident_number, i.status, i.priority, i.channel, i.source, i.received_at, i.occurred_at, i.created_at, i.town, i.quarter, i.location, i.reporter_information, i.reporter_phone, i.description, i.related_equipment, i.latitude, i.longitude, i.duplicate_of_id, i.deleted_at, i.deleted_reason, u.full_name AS deleted_by_name';
        $row = $db->table('incidents i')->select($cols)->join('users u', 'u.id = i.deleted_by', 'left')
            ->where('i.id', (int) $id)->where('i.deleted_at IS NOT NULL', null, false)->get()->getRowArray();
        if (! $row) { return $this->fail('Archived incident not found.', 404); }
        $brief = 'id, incident_number, status, town, quarter, location, received_at, latitude, longitude, deleted_at';
        $original = $row['duplicate_of_id'] ? $db->table('incidents')->select($brief)->where('id', (int) $row['duplicate_of_id'])->get()->getRowArray() : null;
        $dups = $db->table('incidents')->select($brief)->where('duplicate_of_id', (int) $id)->where('id <>', (int) $id)->get()->getResultArray();
        $cast = fn ($r) => $r ? array_merge($r, ['id' => (int) $r['id']]) : null;

        return $this->ok([
            'incident'      => array_merge($row, ['id' => (int) $row['id']]),
            'duplicate_of'  => $cast($original),
            'duplicates'    => array_map($cast, $dups),
        ]);
    }

    /** Permanent deletion of an archived incident (operator and administrator). Removes its journal, files and work orders. */
    public function deleteArchivedIncident($id = null)
    {
        if ($deny = Guard::roles(['administrator', 'wmc_operator'])) { return $deny; }
        $db  = db_connect();
        $row = $db->table('incidents')->where('id', (int) $id)->where('deleted_at IS NOT NULL', null, false)->get()->getRowArray();
        if (! $row) { return $this->fail('Only an archived incident can be deleted permanently.', 409); }
        $files = $db->table('attachments')->select('stored_name')->where('incident_id', (int) $id)->get()->getResultArray();
        $wos   = array_column($db->table('work_orders')->select('id')->where('incident_id', (int) $id)->get()->getResultArray(), 'id');
        $db->transStart();
        $db->table('incidents')->where('duplicate_of_id', (int) $id)->update(['duplicate_of_id' => null]);
        if ($wos) {
            $db->table('workflow_events')->whereIn('work_order_id', $wos)->delete();
            $db->table('attachments')->whereIn('work_order_id', $wos)->delete();
            $db->table('network_tasks')->whereIn('work_order_id', $wos)->delete();
            $db->table('work_orders')->whereIn('id', $wos)->delete();
        }
        $db->table('attachments')->where('incident_id', (int) $id)->delete();
        $db->table('workflow_events')->where('incident_id', (int) $id)->delete();
        if (in_array('incident_id', $db->getFieldNames('notifications'), true)) {
            $db->table('notifications')->where('incident_id', (int) $id)->delete();
        }
        $db->table('incidents')->where('id', (int) $id)->delete();
        $db->transComplete();
        if (! $db->transStatus()) { return $this->fail('Could not delete the incident.', 500); }
        foreach ($files as $f) {
            $path = WRITEPATH . 'uploads/attachments/' . $f['stored_name'];
            if (is_file($path)) { @unlink($path); }
        }

        return $this->ok(['message' => 'Incident deleted permanently.']);
    }
}

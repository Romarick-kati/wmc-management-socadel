<?php

namespace App\Controllers;

use App\Libraries\Workflow;
use App\Models\TeamModel;
use App\Models\UnitModel;

/** Exploitation units (orientation targets) and field teams (CDC section 6). */
class ReferenceController extends ApiController
{
    public function units()
    {
        return $this->ok(['data' => (new UnitModel())->orderBy('name')->findAll()]);
    }

    public function createUnit()
    {
        [$d, $e] = Workflow::sanitize(['name' => ['t' => 'text', 'req' => true], 'zone' => ['t' => 'text']], $this->input());
        if ($e) { return $this->fail('Invalid or missing values.', 422, $e); }
        $m = new UnitModel();
        if ($m->where('name', $d['name'])->first()) { return $this->fail('This unit already exists.', 409, ['name' => 'duplicate']); }
        $d['is_active']  = 1;
        $d['created_at'] = \App\Libraries\Clock::now();
        $id = $m->insert($d, true);

        return $this->ok(['unit' => $m->find($id)], 201);
    }

    public function updateUnit($id = null)
    {
        $m = new UnitModel();
        if (! $m->find((int) $id)) { return $this->fail('Unit not found.', 404); }
        [$d, $e] = Workflow::sanitize(['name' => ['t' => 'text'], 'zone' => ['t' => 'text'], 'is_active' => ['t' => 'bool']], $this->input());
        if ($e) { return $this->fail('Invalid or missing values.', 422, $e); }
        if (isset($d['is_active'])) { $d['is_active'] = $d['is_active'] ? 1 : 0; }
        if ($d) { $d['updated_at'] = \App\Libraries\Clock::now(); $m->update((int) $id, $d); }
        if (isset($d['base']) || isset($d['zone'])) { \App\Libraries\TeamLocator::apply((int) $id); }

        return $this->ok(['unit' => $m->find((int) $id)]);
    }

    public function teams()
    {
        $rows = db_connect()->query(
            "SELECT t.*, (SELECT COUNT(*) FROM work_orders w WHERE w.team_id = t.id) AS work_orders_count
             FROM field_teams t ORDER BY t.name"
        )->getResultArray();

        return $this->ok(['data' => $rows]);
    }

    private function teamSpec(bool $creating): array
    {
        return [
            'name'         => ['t' => 'text', 'req' => $creating],
            'base'         => ['t' => 'text'],
            'zone'         => ['t' => 'text'],
            'leader_name'  => ['t' => 'text'],
            'members'      => ['t' => 'text'],
            'availability' => ['t' => 'enum', 'in' => Workflow::TEAM_AVAILABILITY],
        ];
    }

    public function createTeam()
    {
        [$d, $e] = Workflow::sanitize($this->teamSpec(true), $this->input());
        if ($e) { return $this->fail('Invalid or missing values.', 422, $e); }
        $m = new TeamModel();
        if ($m->where('name', $d['name'])->first()) { return $this->fail('This team already exists.', 409, ['name' => 'duplicate']); }
        $d['availability'] = $d['availability'] ?? 'Available';
        $d['created_at']   = \App\Libraries\Clock::now();
        $id = $m->insert($d, true);
        \App\Libraries\TeamLocator::apply((int) $id);

        return $this->ok(['team' => $m->find($id)], 201);
    }

    public function updateTeam($id = null)
    {
        $m = new TeamModel();
        if (! $m->find((int) $id)) { return $this->fail('Team not found.', 404); }
        [$d, $e] = Workflow::sanitize($this->teamSpec(false), $this->input());
        if ($e) { return $this->fail('Invalid or missing values.', 422, $e); }
        if ($d) { $d['updated_at'] = \App\Libraries\Clock::now(); $m->update((int) $id, $d); }

        return $this->ok(['team' => $m->find((int) $id)]);
    }
}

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
        $in = $this->input();
        // the same request sent twice (double click, retry) gives the first result, not a second team
        $reqId = substr(preg_replace('/[^A-Za-z0-9-]/', '', (string) ($this->request->getHeaderLine('X-Request-Id') ?: ($in['request_id'] ?? ''))), 0, 64);
        $cacheKey = $reqId !== '' ? 'team_req_' . md5($reqId) : null;
        if ($cacheKey && ($first = cache()->get($cacheKey))) { return $this->ok(['team' => $first, 'repeated' => true], 201); }

        [$d, $e] = Workflow::sanitize($this->teamSpec(true), $in);
        if ($e) { return $this->fail('Invalid or missing values.', 422, $e); }
        $m = new TeamModel();
        // a team with this name already exists: shown to the user, who confirms (or changes the name)
        $same = $m->where('name', $d['name'])->findAll();
        if ($same && empty($in['confirm_same_name'])) {
            return $this->fail('A team with this name already exists. Change the name, or confirm to create another team with the same name.', 409, ['name' => 'exists'] + ['existing' => array_map(fn ($t) => ['id' => (int) $t['id'], 'base' => $t['base'] ?? null, 'zone' => $t['zone'] ?? null], $same)]);
        }
        $d['availability'] = $d['availability'] ?? 'Available';
        $d['created_at']   = \App\Libraries\Clock::now();
        $id = $m->insert($d, true);
        \App\Libraries\TeamLocator::apply((int) $id);
        $team = $m->find($id);
        if ($cacheKey) { cache()->save($cacheKey, $team, 120); }

        return $this->ok(['team' => $team], 201);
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

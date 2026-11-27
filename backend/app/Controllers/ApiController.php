<?php

namespace App\Controllers;

use App\Libraries\Auth;

/** Base class for the JSON REST API. */
abstract class ApiController extends BaseController
{
    protected function ok($data = [], int $code = 200)
    {
        return $this->response->setStatusCode($code)->setJSON($data);
    }

    protected function fail(string $message, int $code = 400, array $errors = [])
    {
        return $this->response->setStatusCode($code)->setJSON([
            'message' => $message,
            'errors'  => (object) $errors,
        ]);
    }

    /** JSON body (or form post) as an array. */
    protected function input(): array
    {
        $json = null;
        try {
            $json = $this->request->getJSON(true);
        } catch (\Throwable $e) {
            $json = null;
        }

        return is_array($json) ? $json : (array) $this->request->getPost();
    }

    /** Add one line to the traceability journal. */
    protected function journal(int $incidentId, ?int $workOrderId, string $stepKey, string $stepNo, array $data = []): array
    {
        $row = [
            'incident_id'   => $incidentId,
            'work_order_id' => $workOrderId,
            'step_key'      => $stepKey,
            'step_no'       => $stepNo,
            'data'          => json_encode($data, JSON_UNESCAPED_UNICODE),
            'user_id'       => Auth::id(),
            'created_at'    => \App\Libraries\Clock::now(),
        ];
        $db = db_connect();
        $db->table('workflow_events')->insert($row);
        $row['id'] = (int) $db->insertID();

        return $this->decodeEvent($row);
    }

    protected function decodeEvent(array $row): array
    {
        $row['data'] = $row['data'] ? json_decode($row['data'], true) : (object) [];

        return $row;
    }

    /** Events of an incident (all work orders included), oldest first, with the author's name. */
    protected function events(int $incidentId): array
    {
        $rows = db_connect()->table('workflow_events e')
            ->select('e.*, u.full_name AS user_name')
            ->join('users u', 'u.id = e.user_id', 'left')
            ->where('e.incident_id', $incidentId)
            ->orderBy('e.id', 'ASC')->get()->getResultArray();

        return array_map(fn ($r) => $this->decodeEvent($r), $rows);
    }
}

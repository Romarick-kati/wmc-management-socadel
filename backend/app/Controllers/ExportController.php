<?php

namespace App\Controllers;

use App\Libraries\Access;

/**
 * Spreadsheet exports. CSV is written with a UTF-8 byte-order mark and ';' separators so that
 * Microsoft Excel (French and English regional settings) opens it with the accents intact.
 * Native .xlsx and server-side PDF generation need a library that is not installed in this project;
 * PDF reports are produced by the React interface (print to PDF) instead.
 */
class ExportController extends ApiController
{
    private function csv(string $filename, array $header, array $rows)
    {
        $out = fopen('php://temp', 'r+');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, $header, ';');
        foreach ($rows as $r) {
            fputcsv($out, array_map(fn ($v) => is_string($v) && preg_match('/^[=+\-@]/', $v) ? "'" . $v : $v, $r), ';');
        }
        rewind($out);
        $body = stream_get_contents($out);
        fclose($out);

        return $this->response
            ->setHeader('Content-Type', 'text/csv; charset=UTF-8')
            ->setHeader('Content-Disposition', 'attachment; filename="' . $filename . '"')
            ->setHeader('X-Content-Type-Options', 'nosniff')
            ->setBody($body);
    }

    public function incidents()
    {
        if ($deny = Access::deny('reporting')) { return $deny; }
        $rows = db_connect()->table('incidents i')->select('i.*, u.name AS unit_name')->where('i.deleted_at IS NULL', null, false)
            ->join('exploitation_units u', 'u.id = i.target_unit_id', 'left')->orderBy('i.id')->get()->getResultArray();
        $out = array_map(fn ($r) => [
            $r['incident_number'], $r['received_at'], $r['channel'], $r['source'], $r['reported_location'], $r['location'],
            $r['latitude'], $r['longitude'], $r['description'], $r['related_equipment'], $r['priority'], $r['status'],
            $r['current_step'], $r['unit_name'], $r['created_at'],
        ], $rows);

        return $this->csv('wmc-incidents-' . date('Ymd-His') . '.csv', [
            'Numéro / Number', 'Réception / Received', 'Canal / Channel', 'Origine / Source', 'Lieu signalé / Reported location',
            'Lieu confirmé / Confirmed location', 'Latitude', 'Longitude', 'Description', 'Ouvrage / Asset',
            'Priorité / Priority', 'Statut / Status', 'Étape / Step', 'Exploitation / Unit', 'Créé / Created',
        ], $out);
    }

    public function workOrders()
    {
        if ($deny = Access::deny('reporting')) { return $deny; }
        $rows = db_connect()->query(
            "SELECT w.wo_number, i.incident_number, i.priority, w.intervention_type, w.actions, t.name AS team, w.team_leader,
                    w.status, w.intervention_status, w.network_modified, w.created_at
               FROM work_orders w JOIN incidents i ON i.id = w.incident_id LEFT JOIN field_teams t ON t.id = w.team_id WHERE w.deleted_at IS NULL AND i.deleted_at IS NULL ORDER BY w.id"
        )->getResultArray();
        $out = array_map(fn ($r) => array_values($r), $rows);

        return $this->csv('wmc-work-orders-' . date('Ymd-His') . '.csv', [
            'OT / WO', 'Incident', 'Priorité / Priority', 'Type / Type', 'Actions', 'Équipe / Team', 'Chef / Leader',
            'Statut / Status', 'Statut intervention / Intervention status', 'Réseau modifié / Network modified', 'Créé / Created',
        ], $out);
    }
}

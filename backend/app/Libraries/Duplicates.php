<?php

namespace App\Libraries;

/**
 * Duplicate check made by the system (qualification, "traiter les doublons").
 * An incident is a probable duplicate when another open incident, received within the window,
 * has coordinates within the radius. The operator decides afterwards. The radius and window are
 * provisional settings (Settings, "duplicates.*") until Eneo confirms the definition of a duplicate.
 */
class Duplicates
{
    /** Earth distance in metres between two coordinates. */
    public static function distance(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $r = 6371000.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLon / 2) ** 2;

        return 2 * $r * asin(min(1.0, sqrt($a)));
    }

    /** Candidates for one incident, nearest first. Sets duplicate_checked / duplicate_of_id on the incident. */
    public static function check(int $incidentId): array
    {
        $db  = db_connect();
        $inc = $db->table('incidents')->where('id', $incidentId)->get()->getRowArray();
        if (! $inc) { return []; }
        $days  = (int) (Settings::get('duplicates.window_days') ?? 30);
        $since = date('Y-m-d H:i:s', strtotime(Clock::now()) - $days * 86400);
        $hasPos = $inc['latitude'] !== null && $inc['longitude'] !== null;
        if (! $hasPos) {
            // No position yet (no internet, or not calculated): the same town, district and place name is a duplicate.
            $norm = fn ($v) => mb_strtolower(trim(preg_replace('/\s+/', ' ', (string) $v)));
            $rows = $db->table('incidents')->select('id, incident_number, location, quarter, town, received_at, status')
                ->where('id <>', $incidentId)->where('deleted_at IS NULL', null, false)->where('status <>', 'Closed')
                ->where('received_at >=', $since)->get()->getResultArray();
            $found = [];
            foreach ($rows as $r) {
                if ($norm($r['location']) !== '' && $norm($r['location']) === $norm($inc['location']) && $norm($r['quarter']) === $norm($inc['quarter']) && $norm($r['town']) === $norm($inc['town'])) {
                    $found[] = ['id' => (int) $r['id'], 'incident_number' => $r['incident_number'], 'location' => $r['location'], 'quarter' => $r['quarter'], 'received_at' => $r['received_at'], 'status' => $r['status'], 'distance_m' => null, 'match' => 'place_name'];
                }
            }
            $db->table('incidents')->where('id', $incidentId)->update(['duplicate_checked' => $found ? 1 : 0, 'duplicate_of_id' => $found ? $found[0]['id'] : null]);

            return $found;
        }
        $radius = (float) (Settings::get('duplicates.radius_m') ?? 100);
        $rows = $db->table('incidents')
            ->select('id, incident_number, location, quarter, town, received_at, status, latitude, longitude')
            ->where('id <>', $incidentId)->where('deleted_at IS NULL', null, false)
            ->where('status <>', 'Closed')->where('latitude IS NOT NULL', null, false)
            ->where('received_at >=', $since)->get()->getResultArray();

        $found = [];
        foreach ($rows as $r) {
            $d = self::distance((float) $inc['latitude'], (float) $inc['longitude'], (float) $r['latitude'], (float) $r['longitude']);
            if ($d <= $radius) {
                $found[] = ['id' => (int) $r['id'], 'incident_number' => $r['incident_number'], 'location' => $r['location'],
                    'quarter' => $r['quarter'], 'received_at' => $r['received_at'], 'status' => $r['status'], 'distance_m' => round($d)];
            }
        }
        usort($found, fn ($a, $b) => $a['distance_m'] <=> $b['distance_m']);

        $db->table('incidents')->where('id', $incidentId)->update([
            'duplicate_checked' => $found ? 1 : 0,
            'duplicate_of_id'   => $found ? $found[0]['id'] : null,
        ]);

        return $found;
    }
}

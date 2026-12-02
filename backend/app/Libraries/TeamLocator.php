<?php

namespace App\Libraries;

/** Calculates the coordinates of a field team's base from its base name, like the incident places. */
class TeamLocator
{
    public static function apply(int $teamId): string
    {
        $db   = db_connect();
        $team = $db->table('field_teams')->where('id', $teamId)->get()->getRowArray();
        if (! $team) { return 'no_team'; }
        $query = trim(implode(', ', array_filter([$team['base'] ?? '', $team['zone'] ?? '', 'Douala', 'Cameroon'])));
        if (trim((string) ($team['base'] ?? '')) === '') {
            $db->table('field_teams')->where('id', $teamId)->update(['geo_status' => 'no_place', 'geo_source' => null]);

            return 'no_place';
        }
        $result = Geocoder::locate($query);
        if (is_array($result)) {
            $db->table('field_teams')->where('id', $teamId)->update([
                'latitude' => round($result['lat'], 7), 'longitude' => round($result['lon'], 7),
                'geo_status' => 'found', 'geo_source' => 'OpenStreetMap (Nominatim)',
            ]);

            return 'found';
        }
        $status = $result === null ? 'not_found' : (string) $result;
        $db->table('field_teams')->where('id', $teamId)->update(['latitude' => null, 'longitude' => null, 'geo_status' => $status, 'geo_source' => null]);

        return $status;
    }
}

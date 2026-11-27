<?php

namespace App\Libraries;

/**
 * Computes the coordinates of an incident from its place names (precise place, district) in its town,
 * and stores them on the incident. Used at registration (step 2), at qualification (step 3,
 * "Géolocalisation : confirmation du lieu") and by the retry button.
 */
class Locator
{
    /** @return string the resulting status (found, not_found, unavailable, no_place, disabled) */
    public static function apply(int $incidentId): string
    {
        $db  = db_connect();
        $inc = $db->table('incidents')->where('id', $incidentId)->get()->getRowArray();
        if (! $inc) {
            return 'no_place';
        }
        $town  = $inc['town'] ?: 'Douala';
        $names = array_values(array_filter([$inc['location'], $inc['quarter']], fn ($v) => $v !== null && trim((string) $v) !== ''));
        if (! $names) {
            $db->table('incidents')->where('id', $incidentId)->update(['geo_status' => 'no_place', 'geo_source' => null, 'geo_query' => null, 'geo_points' => null]);

            return 'no_place';
        }

        $points = [];
        $error  = null;
        foreach ($names as $name) {
            $query  = trim($name) . ', ' . $town . ', Cameroun';
            $result = Geocoder::locate($query);
            if (is_array($result)) {
                $points[] = ['name' => trim($name), 'lat' => $result['lat'], 'lon' => $result['lon']];
            } elseif (is_string($result)) {
                $error = $result;
                break;
            }
        }
        $first = trim($names[0]) . ', ' . $town . ', Cameroun';

        if ($points) {
            $status = 'found';
            $db->table('incidents')->where('id', $incidentId)->update([
                'latitude' => $points[0]['lat'], 'longitude' => $points[0]['lon'], 'geo_status' => $status,
                'geo_source' => 'OpenStreetMap (Nominatim)', 'geo_query' => mb_substr($first, 0, 255),
                'geo_points' => json_encode($points, JSON_UNESCAPED_UNICODE), 'updated_at' => \App\Libraries\Clock::now(),
            ]);

            Duplicates::check($incidentId);

            return $status;
        }
        $status = $error ?? 'not_found';
        $db->table('incidents')->where('id', $incidentId)->update([
            'geo_status' => $status, 'geo_source' => null, 'geo_query' => mb_substr($first, 0, 255), 'geo_points' => null,
        ]);

        return $status;
    }
}

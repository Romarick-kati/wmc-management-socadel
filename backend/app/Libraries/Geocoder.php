<?php

namespace App\Libraries;

/**
 * Turns a place name into coordinates, using the public OpenStreetMap Nominatim service.
 * Needs internet access on the server. Configure in .env:
 *   geocoder.enabled = true
 *   geocoder.baseUrl = https://nominatim.openstreetmap.org/search
 * If the service is unreachable, the incident is still registered; the status says why.
 */
class Geocoder
{
    /** @return array{lat: float, lon: float}|null|string  coordinates, null (not found) or an error key */
    public static function locate(string $query)
    {
        if (! filter_var(env('geocoder.enabled', true), FILTER_VALIDATE_BOOLEAN)) {
            return 'disabled';
        }
        $base = (string) env('geocoder.baseUrl', 'https://nominatim.openstreetmap.org/search');
        $url  = $base . (str_contains($base, '?') ? '&' : '?') . http_build_query(['format' => 'json', 'limit' => 1, 'q' => $query]);

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 6,
            CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_HTTPHEADER     => ['User-Agent: WMC-SOCADEL/1.0 (internal incident platform)', 'Accept: application/json'],
        ]);
        $body = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($body === false || $code !== 200) {
            return 'unavailable';
        }
        $rows = json_decode((string) $body, true);
        if (! is_array($rows) || empty($rows[0]['lat']) || empty($rows[0]['lon'])) {
            return null;
        }

        return ['lat' => (float) $rows[0]['lat'], 'lon' => (float) $rows[0]['lon']];
    }
}

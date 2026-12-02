<?php

namespace App\Libraries;

/**
 * Travel estimate from a team position to an incident. Uses a road-routing server when one is configured
 * (travel.routing_url); otherwise the straight-line distance x road factor, at the average speed. Both are
 * adjusted for the traffic windows of Douala time. The result says which method was used.
 */
class Travel
{
    public static function estimate(float $fromLat, float $fromLng, float $toLat, float $toLng, \DateTimeImmutable $departUtc): array
    {
        $local      = $departUtc->setTimezone(new \DateTimeZone('Africa/Douala'));
        $multiplier = self::trafficMultiplier($local);
        $straight   = self::haversineKm($fromLat, $fromLng, $toLat, $toLng);
        $road       = (float) Settings::get('travel.road_factor');
        $speed      = max(1.0, (float) Settings::get('travel.speed_kmh'));

        $method   = 'estimate';
        $distance = $straight * $road;
        $minutes  = ($distance / ($speed * $multiplier)) * 60;

        $url = trim((string) Settings::get('travel.routing_url'));
        if ($url !== '') {
            $route = self::route($url, $fromLat, $fromLng, $toLat, $toLng);
            if ($route !== null) {
                $method   = 'road_network';
                $distance = $route['km'];
                $minutes  = $route['minutes'] / $multiplier;   // routing servers give free-flow times
            }
        }
        $minutes = max(1, (int) ceil($minutes));

        return [
            'distance_km'        => round($distance, 2),
            'straight_line_km'   => round($straight, 2),
            'duration_min'       => $minutes,
            'method'             => $method,
            'traffic_multiplier' => $multiplier,
            'depart_local'       => $local->format('Y-m-d H:i'),
            'eta_utc'            => $departUtc->modify('+' . $minutes . ' minutes')->format('Y-m-d H:i:s'),
        ];
    }

    /** Speed multiplier at a Douala local time: the first matching window applies, otherwise 1.0. */
    public static function trafficMultiplier(\DateTimeImmutable $local): float
    {
        $hm = $local->format('H:i');
        foreach ((array) Settings::get('travel.traffic_windows') as $w) {
            if (isset($w['from'], $w['to'], $w['multiplier']) && $hm >= $w['from'] && $hm < $w['to']) {
                return max(0.1, min(1.0, (float) $w['multiplier']));
            }
        }

        return 1.0;
    }

    public static function haversineKm(float $lat1, float $lng1, float $lat2, float $lng2): float
    {
        $r = 6371.0;
        $dLat = deg2rad($lat2 - $lat1);
        $dLng = deg2rad($lng2 - $lng1);
        $a = sin($dLat / 2) ** 2 + cos(deg2rad($lat1)) * cos(deg2rad($lat2)) * sin($dLng / 2) ** 2;

        return 2 * $r * asin(min(1.0, sqrt($a)));
    }

    /** Road route from an OSRM-compatible server; null when the server does not answer (the estimate is then used). */
    private static function route(string $base, float $fromLat, float $fromLng, float $toLat, float $toLng): ?array
    {
        $url = rtrim($base, '/') . sprintf('/route/v1/driving/%F,%F;%F,%F?overview=false', $fromLng, $fromLat, $toLng, $toLat);
        $ch  = curl_init($url);
        curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 6, CURLOPT_CONNECTTIMEOUT => 4]);
        $body = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($body === false || $code !== 200) { return null; }
        $json = json_decode((string) $body, true);
        if (! isset($json['routes'][0]['distance'], $json['routes'][0]['duration'])) { return null; }

        return ['km' => $json['routes'][0]['distance'] / 1000, 'minutes' => $json['routes'][0]['duration'] / 60];
    }
}

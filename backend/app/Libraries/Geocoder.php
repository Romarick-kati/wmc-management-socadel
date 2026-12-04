<?php

namespace App\Libraries;

/**
 * Finds a place on the map from its name (OpenStreetMap Nominatim). Needs internet access on the server.
 *
 * - Place names are translated to French where a common word is known (market -> marché, ...).
 * - A quarter name with a small spelling mistake is matched to the nearest known Douala quarter.
 * - The search is limited to Cameroon, and prefers Douala. A result outside Cameroon is ignored.
 * - If the exact place is not found, the quarter, then the town, are used: those results are "approximate".
 *
 * Configure in .env:  geocoder.enabled = true,  geocoder.baseUrl = https://nominatim.openstreetmap.org/search
 */
class Geocoder
{
    /** Known quarters of Douala (names as people write them). Editable list, used for spelling correction. */
    public const QUARTERS = [
        'Akwa', 'Bonanjo', 'Bonapriso', 'Bonaberi', 'Bepanda', 'Bali', 'Deido', 'Makepe', 'Logbaba', 'Bonamoussadi',
        'Ndokoti', 'New Bell', 'Bassa', 'Ndogbong', 'Bonamoussongo', 'Kotto', 'Ngangue', 'Logpom', 'Cité des Palmiers',
        'Nkongmondo', 'Bessengue', 'Japoma', 'Denver', 'Ndogpassi', 'Mambanda', 'Ndobo', 'Bonamikano', 'Bepanda Omnisport',
        'Bonabéri', 'Makepe Missoke', 'Ndogsimbi', 'Bonaloka', 'Nyalla', 'Ndokotti', 'Bepanda Banka', 'Cité SIC',
    ];

    /** Common English place words and their French equivalents (for names typed in English). */
    public const FRENCH = [
        'market' => 'marché', 'hospital' => 'hôpital', 'health centre' => 'centre de santé', 'school' => 'école',
        'primary school' => 'école primaire', 'church' => 'église', 'mosque' => 'mosquée', 'station' => 'gare',
        'bridge' => 'pont', 'crossroads' => 'carrefour', 'junction' => 'carrefour', 'roundabout' => 'rond-point',
        'stadium' => 'stade', 'pharmacy' => 'pharmacie', 'police station' => 'commissariat', 'town hall' => 'mairie',
        'petrol station' => 'station-service', 'gas station' => 'station-service', 'bank' => 'banque',
    ];

    private const BBOX_DOUALA = '9.55,4.20,9.95,3.85'; // lon1,lat1,lon2,lat2 (preferred area)

    /** Translates common English place words to French, whole words, any case. */
    public static function toFrench(string $place): string
    {
        foreach (self::FRENCH as $en => $fr) {
            $place = preg_replace('/\b' . preg_quote($en, '/') . '\b/iu', $fr, $place);
        }

        return trim(preg_replace('/\s+/', ' ', $place));
    }

    /** Lower case, no accents, no punctuation: used to compare names. */
    public static function normalize(string $s): string
    {
        $ascii = @iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s);
        $ascii = $ascii === false ? $s : $ascii;
        $ascii = strtolower(preg_replace('/[^a-zA-Z0-9 ]+/', ' ', $ascii));

        return trim(preg_replace('/\s+/', ' ', $ascii));
    }

    /** The nearest known quarter, when the spelling is close (a small number of letters differ). */
    public static function correctQuarter(string $quarter): string
    {
        $q = trim($quarter);
        if ($q === '') { return $q; }
        $n = self::normalize($q);
        $best = null; $dist = PHP_INT_MAX;
        foreach (self::QUARTERS as $known) {
            $d = levenshtein($n, self::normalize($known));
            if ($d < $dist) { $dist = $d; $best = $known; }
        }
        $allowed = strlen($n) <= 4 ? 1 : 2;

        return $best !== null && $dist <= $allowed ? $best : $q;
    }

    /**
     * Search queries in order of precision: the place in its quarter, the place in the town, the quarter, the town.
     * @return array<int, array{query: string, precision: string}>
     */
    public static function candidates(string $place, string $quarter, string $town): array
    {
        $town = trim($town) !== '' ? trim($town) : 'Douala';
        $p = self::toFrench(trim($place));
        $q = self::correctQuarter(trim($quarter));
        $out = [];
        if ($p !== '' && $q !== '') { $out[] = ['query' => "$p, $q, $town, Cameroun", 'precision' => 'precise']; }
        if ($p !== '') { $out[] = ['query' => "$p, $town, Cameroun", 'precision' => 'precise']; }
        if ($q !== '') { $out[] = ['query' => "$q, $town, Cameroun", 'precision' => 'approximate']; }
        $out[] = ['query' => "$town, Cameroun", 'precision' => 'approximate'];

        $seen = []; $unique = [];
        foreach ($out as $c) { if (! isset($seen[$c['query']])) { $seen[$c['query']] = true; $unique[] = $c; } }

        return $unique;
    }

    /**
     * Finds a place from the operator's words. Returns coordinates, or null (not found), or an error key.
     * @return array{lat: float, lon: float, display: string, precision: string}|null|string
     */
    public static function locatePlace(string $place, string $quarter, string $town = 'Douala')
    {
        $last = null;
        foreach (self::candidates($place, $quarter, $town) as $c) {
            $hit = self::search($c['query']);
            if (is_string($hit)) { return $hit; }
            if ($hit !== null) { return $hit + ['precision' => $c['precision']]; }
            $last = null;
        }

        return $last;
    }

    /** @return array{lat: float, lon: float}|null|string  kept for the team locator (single query) */
    public static function locate(string $query)
    {
        $hit = self::search($query);
        if (is_string($hit) || $hit === null) { return $hit; }

        return ['lat' => $hit['lat'], 'lon' => $hit['lon']];
    }

    /**
     * One search. Returns the best result inside Cameroon (Douala preferred), null when nothing is found,
     * or an error key ('disabled', 'unavailable').
     */
    private static function search(string $query)
    {
        if (! filter_var(env('geocoder.enabled', true), FILTER_VALIDATE_BOOLEAN)) { return 'disabled'; }
        $base = (string) env('geocoder.baseUrl', 'https://nominatim.openstreetmap.org/search');
        $params = [
            'format' => 'jsonv2', 'limit' => 5, 'q' => $query, 'countrycodes' => 'cm',
            'accept-language' => 'fr', 'addressdetails' => 1, 'viewbox' => self::BBOX_DOUALA, 'bounded' => 0,
        ];
        $url = $base . (str_contains($base, '?') ? '&' : '?') . http_build_query($params);

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_CONNECTTIMEOUT => 4,
            CURLOPT_HTTPHEADER => ['User-Agent: WMC-SOCADEL/1.0 (internal incident platform)', 'Accept: application/json'],
        ]);
        $body = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        if ($body === false || $code !== 200) { return 'unavailable'; }
        $rows = json_decode((string) $body, true);
        if (! is_array($rows)) { return null; }

        $inside = [];
        foreach ($rows as $r) {
            if (! isset($r['lat'], $r['lon'])) { continue; }
            $lat = (float) $r['lat']; $lon = (float) $r['lon'];
            if ($lat < 1.6 || $lat > 13.1 || $lon < 8.4 || $lon > 16.3) { continue; } // outside Cameroon
            $inside[] = ['lat' => $lat, 'lon' => $lon, 'display' => (string) ($r['display_name'] ?? ''), 'importance' => (float) ($r['importance'] ?? 0)];
        }
        if (! $inside) { return null; }
        usort($inside, fn ($a, $b) => $b['importance'] <=> $a['importance']);

        return $inside[0];
    }
}

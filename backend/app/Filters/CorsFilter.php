<?php

namespace App\Filters;

use CodeIgniter\Filters\FilterInterface;
use CodeIgniter\HTTP\RequestInterface;
use CodeIgniter\HTTP\ResponseInterface;

/**
 * Allows the React frontend (another origin during development) to call the API.
 * Allowed origins come from .env: app.allowedOrigins = http://localhost:5173,http://127.0.0.1:5173
 */
class CorsFilter implements FilterInterface
{
    private function applyHeaders(RequestInterface $request, ResponseInterface $response): ResponseInterface
    {
        $allowed = array_map('trim', explode(',', (string) env('app.allowedOrigins', 'http://localhost:5173,http://127.0.0.1:5173')));
        $origin  = $request->getHeaderLine('Origin');

        if ($origin !== '' && in_array($origin, $allowed, true)) {
            $response->setHeader('Access-Control-Allow-Origin', $origin)
                ->setHeader('Vary', 'Origin')
                ->setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Accept-Language')
                ->setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
                ->setHeader('Access-Control-Max-Age', '3600');
        }

        return $response;
    }

    public function before(RequestInterface $request, $arguments = null)
    {
        // Security headers on every response (also refusals).
        header('X-Content-Type-Options: nosniff');
        header('X-Frame-Options: DENY');
        header('Referrer-Policy: no-referrer');
        header('Cross-Origin-Resource-Policy: same-site');
        header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
        header('Permissions-Policy: camera=(self), geolocation=(self), microphone=()');
        header_remove('X-Powered-By');
        // Set for every request, so a refusal (401/403/422) is readable by the browser too.
        $allowed = array_map('trim', explode(',', (string) env('app.allowedOrigins', 'http://localhost:5173,http://127.0.0.1:5173')));
        $origin  = $request->getHeaderLine('Origin');
        if ($origin !== '' && in_array($origin, $allowed, true)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
        }
        if (strtoupper($request->getMethod()) === 'OPTIONS') {
            return $this->applyHeaders($request, service('response'))->setStatusCode(204);
        }

        return null;
    }

    public function after(RequestInterface $request, ResponseInterface $response, $arguments = null)
    {
        return $this->applyHeaders($request, $response);
    }
}

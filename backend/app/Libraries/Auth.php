<?php

namespace App\Libraries;

/** Minimal bearer-token authentication (tokens are stored hashed). */
class Auth
{
    private static ?array $user = null;

    public static function hash(string $token): string
    {
        return hash('sha256', $token);
    }

    public static function resolve(string $header): ?array
    {
        if (! preg_match('/^Bearer\s+([A-Fa-f0-9]{64})$/', trim($header), $m)) {
            return null;
        }

        $row = db_connect()->table('users')
            ->where('api_token_hash', self::hash($m[1]))
            ->where('is_active', 1)
            ->where('token_expires_at >', \App\Libraries\Clock::now())
            ->get()->getRowArray();

        if (! $row) {
            return null;
        }

        unset($row['password_hash'], $row['api_token_hash']);

        return self::$user = $row;
    }

    public static function user(): ?array
    {
        return self::$user;
    }

    public static function id(): ?int
    {
        return self::$user ? (int) self::$user['id'] : null;
    }
}

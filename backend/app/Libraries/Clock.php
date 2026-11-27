<?php

namespace App\Libraries;

/**
 * The single clock of the system. Every timestamp is stored as a UTC instant. Screens show each
 * instant in the time zone of the device that displays it (the same time as the device clock).
 */
class Clock
{
    public const TIMEZONE = 'UTC';

    public static function now(): string
    {
        return gmdate('Y-m-d H:i:s');
    }
}

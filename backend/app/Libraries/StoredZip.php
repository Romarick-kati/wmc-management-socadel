<?php

namespace App\Libraries;

/**
 * Minimal ZIP writer (no compression, UTF-8 names). Used for the incident folder download, so that the
 * server does not need the PHP zip extension.
 */
class StoredZip
{
    private array $entries = [];

    public function add(string $name, string $data): void
    {
        $this->entries[] = [$name, $data];
    }

    public function output(): string
    {
        $body = '';
        $central = '';
        $offset = 0;
        foreach ($this->entries as [$name, $data]) {
            $crc = crc32($data) & 0xFFFFFFFF;
            $len = strlen($data);
            $nl  = strlen($name);
            $local = pack('VvvvvvVVVvv', 0x04034b50, 20, 0x0800, 0, 0, 0, $crc, $len, $len, $nl, 0) . $name . $data;
            $central .= pack('VvvvvvvVVVvvvvvVV', 0x02014b50, 20, 20, 0x0800, 0, 0, 0, $crc, $len, $len, $nl, 0, 0, 0, 0, 0, $offset) . $name;
            $body .= $local;
            $offset += strlen($local);
        }
        $count = count($this->entries);
        $end = pack('VvvvvVVv', 0x06054b50, 0, 0, $count, $count, strlen($central), $offset, 0);

        return $body . $central . $end;
    }
}

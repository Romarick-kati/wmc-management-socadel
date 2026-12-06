<?php

namespace App\Libraries;

/**
 * Converts pictures that browsers cannot show (TIFF, HEIC: the usual phone format) into JPEG.
 * Uses ImageMagick (the `magick` or `convert` command). If it is not installed, or the conversion fails,
 * the caller keeps the original file, and the preview says the format cannot be shown.
 */
class ImageConverter
{
    /** Extensions converted on upload when they are photos. */
    public const CONVERTIBLE = ['tif', 'tiff', 'heic', 'heif'];

    public static function toJpeg(string $src, string $dst): bool
    {
        if (! is_file($src)) {
            return false;
        }
        foreach (['magick', 'convert'] as $bin) {
            $cmd = $bin . ' ' . escapeshellarg($src . '[0]') . ' -auto-orient -quality 90 '
                . escapeshellarg('JPEG:' . $dst) . ' 2>&1';
            $out = [];
            $code = 0;
            exec($cmd, $out, $code);
            if ($code === 0 && is_file($dst) && filesize($dst) > 0) {
                return true;
            }
            if (is_file($dst)) {
                @unlink($dst);
            }
        }

        return false;
    }

    /** True when ImageMagick can be run on this server (used by the health check and the tests). */
    public static function available(): bool
    {
        foreach (['magick', 'convert'] as $bin) {
            $out = [];
            $code = 1;
            exec($bin . ' -version 2>&1', $out, $code);
            if ($code === 0) {
                return true;
            }
        }

        return false;
    }
}

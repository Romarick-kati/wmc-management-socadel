<?php

namespace App\Controllers;

use App\Libraries\Auth;
use App\Models\UserModel;

class AuthController extends ApiController
{
    public function login()
    {
        $in    = $this->input();
        $email = strtolower(trim((string) ($in['email'] ?? '')));
        $pass  = (string) ($in['password'] ?? '');

        if ($email === '' || $pass === '') {
            return $this->fail('Email and password are required.', 422, ['email' => 'required']);
        }

        $key = 'login_fail_' . md5(strtolower($email) . '|' . $this->request->getIPAddress());
        $fails = (int) (cache()->get($key) ?? 0);
        if ($fails >= 5) {
            return $this->fail('Too many attempts. Try again in 15 minutes.', 429, ['email' => 'throttled']);
        }

        $users = new UserModel();
        $user  = $users->where('email', $email)->where('is_active', 1)->first();

        if (! $user || ! password_verify($pass, $user['password_hash'])) {
            cache()->save($key, $fails + 1, 900);
            return $this->fail('Invalid credentials.', 401);
        }
        cache()->delete($key);

        $token = bin2hex(random_bytes(32));
        $users->update($user['id'], [
            'api_token_hash'   => Auth::hash($token),
            'token_expires_at' => date('Y-m-d H:i:s', time() + 12 * 3600),
            'updated_at'       => \App\Libraries\Clock::now(),
        ]);

        unset($user['password_hash'], $user['api_token_hash'], $user['token_expires_at']);

        return $this->ok(['token' => $token, 'user' => $user]);
    }

    public function me()
    {
        $u = Auth::user();
        $u['has_avatar'] = ! empty($u['avatar_path']);
        unset($u['avatar_path']);

        return $this->ok(['user' => $u]);
    }

    /** The signed-in user uploads or replaces his own profile photo (jpg, png or webp, 2 MB max). */
    public function uploadAvatar()
    {
        $file = $this->request->getFile('avatar');
        if (! $file || ! $file->isValid() || $file->hasMoved()) {
            return $this->fail('No valid image received.', 422, ['avatar' => 'invalid']);
        }
        $ext  = strtolower($file->getExtension());
        $mime = (new \finfo(FILEINFO_MIME_TYPE))->file($file->getTempName());
        $ok   = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'];
        if (! isset($ok[$ext]) || $ok[$ext] !== $mime) {
            return $this->fail('Only JPG, PNG or WEBP images are accepted.', 422, ['avatar' => 'type']);
        }
        if ($file->getSize() > 2 * 1024 * 1024 || $file->getSize() === 0) {
            return $this->fail('The image must be between 1 byte and 2 MB.', 422, ['avatar' => 'size']);
        }
        $dir = WRITEPATH . 'uploads/avatars';
        if (! is_dir($dir)) { mkdir($dir, 0775, true); }
        $name = 'user-' . Auth::id() . '.' . $ext;
        foreach (glob($dir . '/user-' . Auth::id() . '.*') ?: [] as $old) { @unlink($old); }
        $file->move($dir, $name, true);
        (new UserModel())->update(Auth::id(), ['avatar_path' => $name]);

        return $this->ok(['message' => 'Saved.', 'has_avatar' => true]);
    }

    /** Serves the signed-in user's own photo (authenticated). */
    public function avatar()
    {
        $user = Auth::user();
        $path = $user && ! empty($user['avatar_path']) ? WRITEPATH . 'uploads/avatars/' . $user['avatar_path'] : null;
        if (! $path || ! is_file($path)) {
            return $this->fail('No photo.', 404);
        }
        $mime = ['jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'][pathinfo($path, PATHINFO_EXTENSION)];

        return $this->response->setHeader('Content-Type', $mime)->setHeader('Cache-Control', 'private, max-age=60')->setBody(file_get_contents($path));
    }

    public function logout()
    {
        (new UserModel())->update(Auth::id(), ['api_token_hash' => null, 'token_expires_at' => null]);

        return $this->ok(['message' => 'Logged out.']);
    }

    /** The user chooses the interface language (fr/en); it is remembered for the next login. */
    public function language()
    {
        $lang = (string) ($this->input()['language'] ?? '');
        if (! in_array($lang, ['fr', 'en'], true)) {
            return $this->fail('Invalid language.', 422);
        }
        (new UserModel())->update(Auth::id(), ['language' => $lang]);

        return $this->ok(['language' => $lang]);
    }
}

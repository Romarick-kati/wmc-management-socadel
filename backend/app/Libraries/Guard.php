<?php

namespace App\Libraries;

/** Role checks for actions that are more sensitive than a module switch. */
class Guard
{
    public static function roles(array $roles)
    {
        $user = Auth::user();
        if (! $user || ! in_array($user['role'], $roles, true)) {
            return service('response')->setStatusCode(403)->setJSON([
                'message' => 'Your role cannot perform this action.', 'code' => 'forbidden', 'errors' => (object) [],
            ]);
        }

        return null;
    }
}

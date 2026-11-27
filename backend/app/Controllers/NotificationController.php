<?php

namespace App\Controllers;

use App\Libraries\Access;
use App\Libraries\Auth;

/** In-app notifications for the role of the signed-in user (proposed feature). */
class NotificationController extends ApiController
{
    private function visible()
    {
        $role = Auth::user()['role'];

        return db_connect()->table('notifications n')
            ->select('n.*, i.incident_number, (r.user_id IS NOT NULL) AS is_read', false)
            ->join('incidents i', 'i.id = n.incident_id', 'left')
            ->join('notification_reads r', 'r.notification_id = n.id AND r.user_id = ' . (int) Auth::id(), 'left', false)
            ->like('n.target_roles', ',' . $role . ',');
    }

    public function index()
    {
        if ($deny = Access::deny('notifications')) { return $deny; }
        $rows = $this->visible()->orderBy('n.id', 'DESC')->limit(40)->get()->getResultArray();
        $unread = 0;
        foreach ($rows as &$r) { $r['is_read'] = (bool) $r['is_read']; $unread += $r['is_read'] ? 0 : 1; }

        return $this->ok(['data' => $rows, 'unread' => $unread]);
    }

    public function read($id = null)
    {
        if ($deny = Access::deny('notifications')) { return $deny; }
        db_connect()->query('INSERT IGNORE INTO notification_reads (notification_id, user_id, read_at) VALUES (?,?,?)', [(int) $id, Auth::id(), \App\Libraries\Clock::now()]);

        return $this->ok(['message' => 'ok']);
    }

    /** Marks every notification visible to the user as read (no page limit). */
    public function readAll()
    {
        if ($deny = Access::deny('notifications')) { return $deny; }
        db_connect()->query(
            'INSERT IGNORE INTO notification_reads (notification_id, user_id, read_at)
             SELECT n.id, ?, ? FROM notifications n
              WHERE n.target_roles LIKE ?
                AND NOT EXISTS (SELECT 1 FROM notification_reads r WHERE r.notification_id = n.id AND r.user_id = ?)',
            [Auth::id(), \App\Libraries\Clock::now(), '%,' . Auth::user()['role'] . ',%', Auth::id()]
        );

        return $this->ok(['message' => 'ok']);
    }
}

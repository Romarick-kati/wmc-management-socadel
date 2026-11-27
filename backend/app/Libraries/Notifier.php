<?php

namespace App\Libraries;

/**
 * In-app notifications (proposed feature). Recipients per event come from the
 * provisional setting "notifications.rules"; read marks are stored per user.
 */
class Notifier
{
    public static function emit(string $event, ?int $incidentId, ?int $workOrderId = null, ?string $reference = null): void
    {
        if (! Access::moduleEnabled('notifications')) {
            return;
        }
        $roles = (Settings::get('notifications.rules') ?? [])[$event] ?? [];
        if (! $roles) {
            return;
        }
        db_connect()->table('notifications')->insert([
            'event_type'    => $event,
            'incident_id'   => $incidentId,
            'work_order_id' => $workOrderId,
            'reference'     => $reference,
            'target_roles'  => ',' . implode(',', $roles) . ',',
            'created_by'    => Auth::id(),
            'created_at'    => \App\Libraries\Clock::now(),
        ]);
    }
}

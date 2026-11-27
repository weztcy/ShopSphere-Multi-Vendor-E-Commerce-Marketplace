<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class Activity
{
    public static function audit(string $action, string $resource, array $details = []): void
    {
        DB::table('audit_logs')->insert(['user_id' => auth()->id(), 'action' => $action, 'resource' => $resource, 'details' => json_encode($details), 'created_at' => now(), 'updated_at' => now()]);
    }

    public static function notify(int $user, string $title, string $message): void
    {
        DB::table('marketplace_notifications')->insert(['user_id' => $user, 'title' => $title, 'message' => $message, 'created_at' => now(), 'updated_at' => now()]);
    }
}

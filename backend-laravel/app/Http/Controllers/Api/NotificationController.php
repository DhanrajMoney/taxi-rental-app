<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Notification;
use App\Models\NotificationRead;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request)
    {
        $user = $request->user();
        $query = $this->visibleNotificationsQuery($user);

        $unreadCount = (clone $query)
            ->where(function (Builder $q) use ($user) {
                $q->where(function (Builder $personal) {
                    $personal->whereNotNull('user_id')->whereNull('read_at');
                })->orWhere(function (Builder $broadcast) use ($user) {
                    $broadcast->whereNull('user_id')
                        ->whereDoesntHave('reads', fn (Builder $r) => $r->where('user_id', $user->id));
                });
            })
            ->count();

        $notifications = $query
            ->with(['reads' => fn ($r) => $r->where('user_id', $user->id)])
            ->orderByDesc('created_at')
            ->limit(30)
            ->get()
            ->map(function (Notification $notification) {
                if ($notification->user_id === null) {
                    $notification->setAttribute('read_at', $notification->reads->first()?->read_at);
                }
                $notification->unsetRelation('reads');

                return $notification;
            });

        return response()->json([
            'unread_count' => $unreadCount,
            'notifications' => $notifications,
        ]);
    }

    public function markAsRead(Request $request, Notification $notification)
    {
        $user = $request->user();

        if ($notification->user_id !== null) {
            if ((int) $notification->user_id !== (int) $user->id) {
                abort(403);
            }

            $notification->update(['read_at' => now()]);

            return response()->json($notification);
        }

        if ($user->role === 'driver') {
            abort(403);
        }

        $read = NotificationRead::firstOrCreate(
            ['notification_id' => $notification->id, 'user_id' => $user->id],
            ['read_at' => now()]
        );

        $notification->setAttribute('read_at', $read->read_at);

        return response()->json($notification);
    }

    public function markAllAsRead(Request $request)
    {
        $user = $request->user();
        $now = now();

        Notification::where('user_id', $user->id)
            ->whereNull('read_at')
            ->update(['read_at' => $now]);

        if ($user->role !== 'driver') {
            $unreadBroadcastIds = Notification::whereNull('user_id')
                ->whereDoesntHave('reads', fn (Builder $r) => $r->where('user_id', $user->id))
                ->pluck('id');

            if ($unreadBroadcastIds->isNotEmpty()) {
                $rows = $unreadBroadcastIds->map(fn ($id) => [
                    'notification_id' => $id,
                    'user_id' => $user->id,
                    'read_at' => $now,
                ])->all();

                NotificationRead::insertOrIgnore($rows);
            }
        }

        return response()->json(['message' => 'All notifications marked as read.']);
    }

    private function visibleNotificationsQuery(User $user): Builder
    {
        if ($user->role === 'driver') {
            return Notification::where('user_id', $user->id);
        }

        return Notification::where(function (Builder $q) use ($user) {
            $q->where('user_id', $user->id)
                ->orWhereNull('user_id');
        });
    }
}

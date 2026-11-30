'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { createClient } from '@/lib/supabase/client';
import { formatRelativeTime } from '@/lib/utils';
import type { Notification } from '@/types/database';

export function NotificationsClient({
  currentUserId,
  initialNotifications,
}: {
  currentUserId: string;
  initialNotifications: Notification[];
}) {
  const [items, setItems] = useState<Notification[]>(initialNotifications);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;
    const channel = supabase
      .channel(`notif-page:${currentUserId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${currentUserId}`,
        },
        (payload) => {
          setItems((prev) => [payload.new as Notification, ...prev]);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  const markAllRead = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('recipient_id', currentUserId)
      .eq('is_read', false);
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const markRead = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  const visible = filter === 'unread' ? items.filter((i) => !i.is_read) : items;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Bell className="h-6 w-6 text-brand-cyan" /> Notifications
          </h1>
          <p className="text-sm text-muted-foreground">Real-time activity across your network.</p>
        </div>
        <Button size="sm" variant="secondary" onClick={markAllRead}>
          <CheckCheck className="h-4 w-4" /> Mark all as read
        </Button>
      </div>

      <div className="flex gap-2">
        <Button size="sm" variant={filter === 'all' ? 'default' : 'outline'} onClick={() => setFilter('all')}>
          All ({items.length})
        </Button>
        <Button size="sm" variant={filter === 'unread' ? 'default' : 'outline'} onClick={() => setFilter('unread')}>
          Unread ({items.filter((i) => !i.is_read).length})
        </Button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="All caught up"
          description="Likes, comments, friend requests, messages, and mentions appear here in real time."
        />
      ) : (
        <div className="space-y-2">
          {visible.map((n) => (
            <Card key={n.id} className={n.is_read ? 'opacity-80' : 'border-brand-cyan/40'}>
              <CardContent className="flex items-center justify-between gap-3 p-4">
                <Link
                  href={n.link_url || '/home'}
                  onClick={() => !n.is_read && markRead(n.id)}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <Avatar
                    src={n.actor?.avatar_url}
                    name={n.actor?.full_name}
                    username={n.actor?.username}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-semibold">
                        {n.actor?.full_name || n.actor?.username || 'ADX Connect'}
                      </span>{' '}
                      <span className="text-muted-foreground">{n.title || n.type}</span>
                    </p>
                    {n.body && <p className="truncate text-xs text-muted-foreground">{n.body}</p>}
                  </div>
                </Link>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-muted-foreground">{formatRelativeTime(n.created_at)}</span>
                  {!n.is_read && <span className="h-2.5 w-2.5 rounded-full bg-brand-cyan" />}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

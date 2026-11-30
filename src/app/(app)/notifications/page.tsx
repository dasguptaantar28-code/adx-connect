import { AppShell } from '@/components/layout/app-shell';
import { NotificationsClient } from '@/components/notifications/notifications-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Notification } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function NotificationsPage() {
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let notifications: Notification[] = [];
  if (supabase) {
    const { data } = await supabase
      .from('notifications')
      .select('*, actor:profiles!notifications_actor_id_fkey(*)')
      .eq('recipient_id', session.userId)
      .order('created_at', { ascending: false })
      .limit(50);
    notifications = (data as Notification[]) ?? [];
  }

  return (
    <AppShell
      profile={session.profile}
      role={session.role}
      unreadNotifications={sidebar.unreadNotifications}
      trendingHashtags={sidebar.trendingHashtags}
      suggestedProfiles={sidebar.suggestedProfiles}
      suggestedGroups={sidebar.suggestedGroups}
      announcements={sidebar.announcements}
    >
      <NotificationsClient currentUserId={session.userId} initialNotifications={notifications} />
    </AppShell>
  );
}

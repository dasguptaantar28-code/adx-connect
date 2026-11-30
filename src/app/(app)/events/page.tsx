import { AppShell } from '@/components/layout/app-shell';
import { EventsClient } from '@/components/events/events-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { SocialEvent } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function EventsPage() {
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let events: SocialEvent[] = [];
  if (supabase) {
    const [{ data: rawEvents }, { data: myRsvps }] = await Promise.all([
      supabase
        .from('events')
        .select('*, creator:profiles(*)')
        .order('starts_at', { ascending: true })
        .limit(30),
      supabase
        .from('event_attendees')
        .select('event_id, status')
        .eq('user_id', session.userId),
    ]);

    const rsvpMap = new Map(
      ((myRsvps as Array<{ event_id: string; status: 'going' | 'interested' }>) ?? []).map((r) => [
        r.event_id,
        r.status,
      ])
    );

    events = ((rawEvents as SocialEvent[]) ?? []).map((ev) => ({
      ...ev,
      my_rsvp: rsvpMap.get(ev.id) ?? null,
    }));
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
      <EventsClient
        currentUserId={session.userId}
        currentProfile={session.profile}
        initialEvents={events}
      />
    </AppShell>
  );
}

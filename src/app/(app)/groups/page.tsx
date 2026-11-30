import { AppShell } from '@/components/layout/app-shell';
import { GroupsClient } from '@/components/groups/groups-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Group } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function GroupsPage() {
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let groups: Group[] = [];
  if (supabase) {
    const [{ data: rawGroups }, { data: myMemberships }] = await Promise.all([
      supabase.from('groups').select('*').order('members_count', { ascending: false }).limit(40),
      supabase.from('group_members').select('group_id, role, status').eq('user_id', session.userId),
    ]);

    const memMap = new Map(
      ((myMemberships as Array<{ group_id: string; role: 'owner' | 'moderator' | 'member'; status: 'active' | 'pending' | 'banned' }>) ?? []).map(
        (m) => [m.group_id, { role: m.role, status: m.status }]
      )
    );

    groups = ((rawGroups as Group[]) ?? []).map((g) => ({
      ...g,
      my_membership: memMap.get(g.id) ?? null,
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
      <GroupsClient currentUserId={session.userId} initialGroups={groups} />
    </AppShell>
  );
}

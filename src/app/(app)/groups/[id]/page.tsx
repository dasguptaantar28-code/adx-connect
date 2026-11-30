import { notFound } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { GroupDetailClient } from '@/components/groups/group-detail-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Group } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function GroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  if (!supabase) notFound();

  const { data: group } = await supabase.from('groups').select('*').eq('id', id).maybeSingle();
  if (!group) notFound();

  const [{ data: members }, { data: posts }] = await Promise.all([
    supabase.from('group_members').select('*, profile:profiles(*)').eq('group_id', id),
    supabase
      .from('group_posts')
      .select('*, author:profiles(*), comments:group_post_comments(*, author:profiles(*))')
      .eq('group_id', id)
      .order('is_announcement', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(30),
  ]);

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
      <GroupDetailClient
        currentUserId={session.userId}
        initialGroup={group as Group}
        initialMembers={(members as never[]) ?? []}
        initialPosts={(posts as never[]) ?? []}
      />
    </AppShell>
  );
}

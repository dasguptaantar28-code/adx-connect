import { AppShell } from '@/components/layout/app-shell';
import { ReelsClient } from '@/components/reels/reels-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Post } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function ReelsPage() {
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let reels: Post[] = [];
  if (supabase) {
    const [{ data: rawReels }, { data: likes }, { data: saves }] = await Promise.all([
      supabase
        .from('posts')
        .select('*, author:profiles(*), media:post_media(*)')
        .eq('post_type', 'reel')
        .eq('is_hidden', false)
        .order('created_at', { ascending: false })
        .limit(25),
      supabase.from('likes').select('post_id').eq('user_id', session.userId),
      supabase.from('saved_posts').select('post_id').eq('user_id', session.userId),
    ]);

    const likedSet = new Set(((likes as Array<{ post_id: string }>) ?? []).map((l) => l.post_id));
    const savedSet = new Set(((saves as Array<{ post_id: string }>) ?? []).map((s) => s.post_id));
    reels = ((rawReels as Post[]) ?? []).map((r) => ({
      ...r,
      liked_by_me: likedSet.has(r.id),
      saved_by_me: savedSet.has(r.id),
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
      <ReelsClient
        currentUserId={session.userId}
        currentProfile={session.profile}
        initialReels={reels}
      />
    </AppShell>
  );
}

import { AppShell } from '@/components/layout/app-shell';
import { FeedClient } from '@/components/feed/feed-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Post, Story } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let posts: Post[] = [];
  let followedIds: string[] = [];
  let stories: Story[] = [];

  if (supabase) {
    const [
      { data: rawPosts },
      { data: myLikes },
      { data: mySaves },
      { data: myHides },
      { data: myFollows },
      { data: activeStories },
    ] = await Promise.all([
      supabase
        .from('posts')
        .select('*, author:profiles(*), media:post_media(*)')
        .eq('is_hidden', false)
        .order('created_at', { ascending: false })
        .limit(35),
      supabase.from('likes').select('post_id').eq('user_id', session.userId).not('post_id', 'is', null),
      supabase.from('saved_posts').select('post_id').eq('user_id', session.userId),
      supabase.from('post_hides').select('post_id').eq('user_id', session.userId),
      supabase.from('follows').select('following_id').eq('follower_id', session.userId),
      supabase
        .from('stories')
        .select('*, author:profiles(*)')
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    const likedSet = new Set(((myLikes as Array<{ post_id: string }>) ?? []).map((r) => r.post_id));
    const savedSet = new Set(((mySaves as Array<{ post_id: string }>) ?? []).map((r) => r.post_id));
    const hiddenSet = new Set(((myHides as Array<{ post_id: string }>) ?? []).map((r) => r.post_id));

    posts = ((rawPosts as Post[]) ?? [])
      .filter((p) => !hiddenSet.has(p.id))
      .map((p) => ({
        ...p,
        liked_by_me: likedSet.has(p.id),
        saved_by_me: savedSet.has(p.id),
      }));

    followedIds = ((myFollows as Array<{ following_id: string }>) ?? []).map((r) => r.following_id);
    stories = (activeStories as Story[]) ?? [];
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
      <FeedClient
        profile={session.profile}
        currentUserId={session.userId}
        initialPosts={posts}
        followedIds={followedIds}
        stories={stories}
      />
    </AppShell>
  );
}

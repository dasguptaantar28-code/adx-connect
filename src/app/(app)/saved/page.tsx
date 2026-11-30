import Link from 'next/link';
import { Bookmark } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PostCard } from '@/components/feed/post-card';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Post } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function SavedPage() {
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let savedPosts: Post[] = [];

  if (supabase) {
    const { data } = await supabase
      .from('saved_posts')
      .select('post:posts(*, author:profiles(*), media:post_media(*))')
      .eq('user_id', session.userId)
      .order('created_at', { ascending: false });

    savedPosts = (((data as unknown as Array<{ post: Post | null }>) ?? [])
      .map((row) => row.post)
      .filter(Boolean) as Post[]).map((p) => ({ ...p, saved_by_me: true }));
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
      <div className="space-y-5">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Bookmark className="h-6 w-6 text-brand-cyan" /> Saved Posts
          </h1>
          <p className="text-sm text-muted-foreground">Posts and resources you bookmarked for later.</p>
        </div>

        {savedPosts.length === 0 ? (
          <EmptyState
            icon={<Bookmark className="h-6 w-6" />}
            title="No saved posts yet"
            description="Tap the bookmark icon on any post in your feed to save it here."
            action={<Link href="/home"><Button size="sm">Browse Feed</Button></Link>}
          />
        ) : (
          <div className="space-y-4">
            {savedPosts.map((post) => (
              <PostCard key={post.id} post={post} currentUserId={session.userId} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}

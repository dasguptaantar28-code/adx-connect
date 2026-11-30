import { AppShell } from '@/components/layout/app-shell';
import { StoriesClient } from '@/components/stories/stories-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Story } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function StoriesPage() {
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let stories: Story[] = [];
  if (supabase) {
    const { data } = await supabase
      .from('stories')
      .select('*, author:profiles(*)')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(30);
    stories = (data as Story[]) ?? [];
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
      <StoriesClient
        currentUserId={session.userId}
        currentProfile={session.profile}
        initialStories={stories}
      />
    </AppShell>
  );
}

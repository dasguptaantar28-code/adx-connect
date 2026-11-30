import { AppShell } from '@/components/layout/app-shell';
import { SearchClient } from '@/components/search/search-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Group, MarketplaceListing, Post, Profile, SocialEvent } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = '' } = await searchParams;
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  const term = q.trim();
  const cleanTag = term.startsWith('#') ? term.slice(1).toLowerCase() : null;

  let users: Profile[] = [];
  let posts: Post[] = [];
  let reels: Post[] = [];
  let groups: Group[] = [];
  let listings: MarketplaceListing[] = [];
  let events: SocialEvent[] = [];

  if (supabase && term) {
    const likeTerm = `%${term}%`;
    const [uRes, pRes, rRes, gRes, mRes, eRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('*')
        .eq('account_status', 'active')
        .or(`username.ilike.${likeTerm},full_name.ilike.${likeTerm}`)
        .limit(12),
      cleanTag
        ? supabase
            .from('posts')
            .select('*, author:profiles(*)')
            .eq('is_hidden', false)
            .eq('post_type', 'standard')
            .contains('hashtags', [cleanTag])
            .limit(15)
        : supabase
            .from('posts')
            .select('*, author:profiles(*)')
            .eq('is_hidden', false)
            .eq('post_type', 'standard')
            .ilike('content', likeTerm)
            .limit(15),
      supabase
        .from('posts')
        .select('*, author:profiles(*)')
        .eq('is_hidden', false)
        .eq('post_type', 'reel')
        .ilike('content', likeTerm)
        .limit(10),
      supabase
        .from('groups')
        .select('*')
        .or(`name.ilike.${likeTerm},description.ilike.${likeTerm},category.ilike.${likeTerm}`)
        .limit(10),
      supabase
        .from('marketplace_listings')
        .select('*, seller:profiles(*)')
        .neq('status', 'removed')
        .or(`title.ilike.${likeTerm},description.ilike.${likeTerm},location.ilike.${likeTerm}`)
        .limit(10),
      supabase
        .from('events')
        .select('*')
        .or(`title.ilike.${likeTerm},description.ilike.${likeTerm}`)
        .limit(10),
    ]);

    users = (uRes.data as Profile[]) ?? [];
    posts = (pRes.data as Post[]) ?? [];
    reels = (rRes.data as Post[]) ?? [];
    groups = (gRes.data as Group[]) ?? [];
    listings = (mRes.data as MarketplaceListing[]) ?? [];
    events = (eRes.data as SocialEvent[]) ?? [];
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
      <SearchClient
        initialQuery={term}
        users={users}
        posts={posts}
        reels={reels}
        groups={groups}
        listings={listings}
        events={events}
        trendingTags={sidebar.trendingHashtags}
      />
    </AppShell>
  );
}

import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { AdminAnnouncement, Group, Profile } from '@/types/database';

export async function getShellSidebarData(userId: string) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return {
      unreadNotifications: 0,
      trendingHashtags: [] as Array<{ tag: string; count: number }>,
      suggestedProfiles: [] as Profile[],
      suggestedGroups: [] as Group[],
      announcements: [] as AdminAnnouncement[],
    };
  }

  const [
    { count: unreadCount },
    { data: recentPosts },
    { data: followingRows },
    { data: candidateProfiles },
    { data: groups },
    { data: announcements },
  ] = await Promise.all([
    supabase
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('recipient_id', userId)
      .eq('is_read', false),
    supabase
      .from('posts')
      .select('hashtags')
      .eq('visibility', 'public')
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('follows').select('following_id').eq('follower_id', userId),
    supabase
      .from('profiles')
      .select('*')
      .neq('id', userId)
      .eq('account_status', 'active')
      .order('followers_count', { ascending: false })
      .limit(12),
    supabase
      .from('groups')
      .select('*')
      .eq('privacy', 'public')
      .order('members_count', { ascending: false })
      .limit(4),
    supabase
      .from('admin_announcements')
      .select('*')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(2),
  ]);

  const tagMap = new Map<string, number>();
  for (const row of (recentPosts as Array<{ hashtags?: string[] }>) ?? []) {
    for (const tag of row.hashtags ?? []) {
      tagMap.set(tag, (tagMap.get(tag) ?? 0) + 1);
    }
  }
  const trendingHashtags = Array.from(tagMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([tag, count]) => ({ tag, count }));

  const followingSet = new Set(
    ((followingRows as Array<{ following_id: string }>) ?? []).map((r) => r.following_id)
  );
  const suggestedProfiles = ((candidateProfiles as Profile[]) ?? [])
    .filter((p) => !followingSet.has(p.id))
    .slice(0, 4);

  return {
    unreadNotifications: unreadCount ?? 0,
    trendingHashtags,
    suggestedProfiles,
    suggestedGroups: (groups as Group[]) ?? [],
    announcements: (announcements as AdminAnnouncement[]) ?? [],
  };
}

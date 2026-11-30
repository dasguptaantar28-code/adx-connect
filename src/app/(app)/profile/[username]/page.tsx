import { notFound } from 'next/navigation';
import { AppShell } from '@/components/layout/app-shell';
import { ProfileClient } from '@/components/profile/profile-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Post, Profile } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  if (!supabase) notFound();

  const { data: targetProfile } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username.toLowerCase())
    .maybeSingle();

  if (!targetProfile) notFound();
  const profile = targetProfile as Profile;

  const [
    { data: postsData },
    { data: followRow },
    { data: friendshipRow },
    { data: requestRows },
    { data: blockRow },
    { data: myLikes },
    { data: mySaves },
  ] = await Promise.all([
    supabase
      .from('posts')
      .select('*, author:profiles(*), media:post_media(*)')
      .eq('author_id', profile.id)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .limit(25),
    supabase
      .from('follows')
      .select('id')
      .eq('follower_id', session.userId)
      .eq('following_id', profile.id)
      .maybeSingle(),
    supabase
      .from('friendships')
      .select('id')
      .eq('user_id', session.userId)
      .eq('friend_id', profile.id)
      .maybeSingle(),
    supabase
      .from('friend_requests')
      .select('id, sender_id, receiver_id, status')
      .or(
        `and(sender_id.eq.${session.userId},receiver_id.eq.${profile.id}),and(sender_id.eq.${profile.id},receiver_id.eq.${session.userId})`
      )
      .eq('status', 'pending'),
    supabase
      .from('user_blocks')
      .select('id')
      .eq('blocker_id', session.userId)
      .eq('blocked_id', profile.id)
      .maybeSingle(),
    supabase.from('likes').select('post_id').eq('user_id', session.userId).not('post_id', 'is', null),
    supabase.from('saved_posts').select('post_id').eq('user_id', session.userId),
  ]);

  let friendStatus: 'none' | 'friends' | 'sent' | 'received' = 'none';
  let requestId: string | null = null;
  if (friendshipRow) {
    friendStatus = 'friends';
  } else if (requestRows && requestRows.length > 0) {
    const req = requestRows[0] as { id: string; sender_id: string };
    requestId = req.id;
    friendStatus = req.sender_id === session.userId ? 'sent' : 'received';
  }

  const likedSet = new Set(((myLikes as Array<{ post_id: string }>) ?? []).map((r) => r.post_id));
  const savedSet = new Set(((mySaves as Array<{ post_id: string }>) ?? []).map((r) => r.post_id));
  const posts = ((postsData as Post[]) ?? []).map((p) => ({
    ...p,
    liked_by_me: likedSet.has(p.id),
    saved_by_me: savedSet.has(p.id),
  }));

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
      <ProfileClient
        initialProfile={profile}
        currentUserId={session.userId}
        initialPosts={posts}
        initialIsFollowing={Boolean(followRow)}
        initialFriendStatus={friendStatus}
        initialRequestId={requestId}
        initialIsBlocked={Boolean(blockRow)}
      />
    </AppShell>
  );
}

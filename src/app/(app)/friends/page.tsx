import { AppShell } from '@/components/layout/app-shell';
import { FriendsClient } from '@/components/friends/friends-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Profile } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function FriendsPage() {
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let incoming: Array<{ id: string; sender_id: string; receiver_id: string; status: string; sender?: Profile }> = [];
  let outgoing: Array<{ id: string; sender_id: string; receiver_id: string; status: string; receiver?: Profile }> = [];
  let friends: Profile[] = [];
  let followers: Profile[] = [];
  let following: Profile[] = [];
  let suggestions: Profile[] = [];

  if (supabase) {
    const [
      { data: inc },
      { data: out },
      { data: fr },
      { data: flwrs },
      { data: flwng },
      { data: candidates },
    ] = await Promise.all([
      supabase
        .from('friend_requests')
        .select('id, sender_id, receiver_id, status, sender:profiles!friend_requests_sender_id_fkey(*)')
        .eq('receiver_id', session.userId)
        .eq('status', 'pending'),
      supabase
        .from('friend_requests')
        .select('id, sender_id, receiver_id, status, receiver:profiles!friend_requests_receiver_id_fkey(*)')
        .eq('sender_id', session.userId)
        .eq('status', 'pending'),
      supabase
        .from('friendships')
        .select('friend:profiles!friendships_friend_id_fkey(*)')
        .eq('user_id', session.userId),
      supabase
        .from('follows')
        .select('follower:profiles!follows_follower_id_fkey(*)')
        .eq('following_id', session.userId),
      supabase
        .from('follows')
        .select('following:profiles!follows_following_id_fkey(*)')
        .eq('follower_id', session.userId),
      supabase
        .from('profiles')
        .select('*')
        .neq('id', session.userId)
        .eq('account_status', 'active')
        .limit(20),
    ]);

    incoming = (inc as unknown as typeof incoming) ?? [];
    outgoing = (out as unknown as typeof outgoing) ?? [];
    friends = (((fr as unknown as Array<{ friend: Profile | null }>) ?? []).map((r) => r.friend).filter(Boolean) as Profile[]);
    followers = (((flwrs as unknown as Array<{ follower: Profile | null }>) ?? []).map((r) => r.follower).filter(Boolean) as Profile[]);
    following = (((flwng as unknown as Array<{ following: Profile | null }>) ?? []).map((r) => r.following).filter(Boolean) as Profile[]);

    const excludeIds = new Set([
      session.userId,
      ...friends.map((f) => f.id),
      ...incoming.map((i) => i.sender_id),
      ...outgoing.map((o) => o.receiver_id),
    ]);
    suggestions = ((candidates as Profile[]) ?? []).filter((p) => !excludeIds.has(p.id)).slice(0, 10);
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
      <FriendsClient
        currentUserId={session.userId}
        initialIncoming={incoming}
        initialOutgoing={outgoing}
        initialFriends={friends}
        initialFollowers={followers}
        initialFollowing={following}
        initialSuggestions={suggestions}
      />
    </AppShell>
  );
}

'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserCheck, UserPlus, UserX, MessageCircle, Users } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import type { Profile } from '@/types/database';

interface FriendRequestItem {
  id: string;
  sender_id: string;
  receiver_id: string;
  status: string;
  sender?: Profile;
  receiver?: Profile;
}

interface FriendsClientProps {
  currentUserId: string;
  initialIncoming: FriendRequestItem[];
  initialOutgoing: FriendRequestItem[];
  initialFriends: Profile[];
  initialFollowers: Profile[];
  initialFollowing: Profile[];
  initialSuggestions: Profile[];
}

export function FriendsClient({
  currentUserId,
  initialIncoming,
  initialOutgoing,
  initialFriends,
  initialFollowers,
  initialFollowing,
  initialSuggestions,
}: FriendsClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [tab, setTab] = useState<'requests' | 'friends' | 'followers' | 'following' | 'discover'>('requests');
  const [incoming, setIncoming] = useState(initialIncoming);
  const [outgoing, setOutgoing] = useState(initialOutgoing);
  const [friends, setFriends] = useState(initialFriends);
  const [following, setFollowing] = useState(initialFollowing);
  const [suggestions, setSuggestions] = useState(initialSuggestions);

  const respondRequest = async (req: FriendRequestItem, action: 'accept' | 'reject' | 'cancel') => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.rpc('respond_friend_request', {
      request_id: req.id,
      action,
    });
    if (error) {
      toast({ title: 'Action failed', description: error.message, tone: 'error' });
      return;
    }

    if (action === 'accept') {
      setIncoming((prev) => prev.filter((r) => r.id !== req.id));
      if (req.sender) setFriends((prev) => [req.sender!, ...prev]);
      toast({ title: 'Friend request accepted!', tone: 'success' });
    } else if (action === 'reject') {
      setIncoming((prev) => prev.filter((r) => r.id !== req.id));
      toast({ title: 'Request declined', tone: 'info' });
    } else {
      setOutgoing((prev) => prev.filter((r) => r.id !== req.id));
      toast({ title: 'Request cancelled', tone: 'info' });
    }
  };

  const sendRequest = async (target: Profile) => {
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from('friend_requests')
      .upsert(
        { sender_id: currentUserId, receiver_id: target.id, status: 'pending' },
        { onConflict: 'sender_id,receiver_id' }
      )
      .select('id')
      .single();
    if (error) {
      toast({ title: 'Could not send request', description: error.message, tone: 'error' });
      return;
    }
    setSuggestions((prev) => prev.filter((p) => p.id !== target.id));
    setOutgoing((prev) => [
      { id: data.id, sender_id: currentUserId, receiver_id: target.id, status: 'pending', receiver: target },
      ...prev,
    ]);
    toast({ title: `Friend request sent to @${target.username}`, tone: 'success' });
  };

  const unfriend = async (targetId: string) => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.rpc('remove_friendship', { target_friend_id: targetId });
    setFriends((prev) => prev.filter((f) => f.id !== targetId));
    toast({ title: 'Removed from friends', tone: 'info' });
  };

  const unfollow = async (targetId: string) => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase
      .from('follows')
      .delete()
      .eq('follower_id', currentUserId)
      .eq('following_id', targetId);
    setFollowing((prev) => prev.filter((f) => f.id !== targetId));
  };

  const openChat = async (targetId: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase.rpc('get_or_create_direct_conversation', {
      other_user_id: targetId,
    });
    if (error || !data) return;
    router.push(`/messages?c=${data}`);
  };

  const tabs = [
    { id: 'requests', label: `Requests (${incoming.length})` },
    { id: 'friends', label: `Friends (${friends.length})` },
    { id: 'followers', label: `Followers (${initialFollowers.length})` },
    { id: 'following', label: `Following (${following.length})` },
    { id: 'discover', label: `Suggested (${suggestions.length})` },
  ] as const;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Friends & Connections</h1>
        <p className="text-sm text-muted-foreground">Manage your network, requests, followers, and discovery.</p>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-card/85 p-1.5">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              tab === t.id ? 'bg-adx-gradient text-white' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'requests' && (
        <div className="space-y-4">
          {incoming.length === 0 && outgoing.length === 0 ? (
            <EmptyState
              icon={<UserPlus className="h-6 w-6" />}
              title="No pending friend requests"
              description="Discover creators and send requests from the Suggested tab."
              action={<Button size="sm" onClick={() => setTab('discover')}>Find Connections</Button>}
            />
          ) : (
            <>
              {incoming.map((req) => (
                <Card key={req.id}>
                  <CardContent className="flex items-center justify-between gap-3 p-4">
                    <Link href={`/profile/${req.sender?.username}`} className="flex items-center gap-3">
                      <Avatar src={req.sender?.avatar_url} name={req.sender?.full_name} username={req.sender?.username} />
                      <div>
                        <p className="text-sm font-semibold">{req.sender?.full_name || req.sender?.username}</p>
                        <p className="text-xs text-muted-foreground">@{req.sender?.username}</p>
                      </div>
                    </Link>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => respondRequest(req, 'accept')}>
                        <UserCheck className="h-4 w-4" /> Accept
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => respondRequest(req, 'reject')}>
                        <UserX className="h-4 w-4" /> Decline
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}

              {outgoing.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Sent Requests</p>
                  {outgoing.map((req) => (
                    <Card key={req.id}>
                      <CardContent className="flex items-center justify-between gap-3 p-4">
                        <Link href={`/profile/${req.receiver?.username}`} className="flex items-center gap-3">
                          <Avatar src={req.receiver?.avatar_url} name={req.receiver?.full_name} username={req.receiver?.username} />
                          <div>
                            <p className="text-sm font-semibold">{req.receiver?.full_name || req.receiver?.username}</p>
                            <p className="text-xs text-muted-foreground">@{req.receiver?.username}</p>
                          </div>
                        </Link>
                        <Button size="sm" variant="ghost" onClick={() => respondRequest(req, 'cancel')}>
                          Cancel
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'friends' && (
        friends.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title="No friends added yet" description="Accept requests or send invites to connect." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {friends.map((friend) => (
              <Card key={friend.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <Link href={`/profile/${friend.username}`} className="flex min-w-0 items-center gap-3">
                    <Avatar src={friend.avatar_url} name={friend.full_name} username={friend.username} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{friend.full_name || friend.username}</p>
                      <p className="truncate text-xs text-muted-foreground">@{friend.username}</p>
                    </div>
                  </Link>
                  <div className="flex gap-1.5">
                    <Button size="icon" variant="secondary" onClick={() => openChat(friend.id)} title="Message">
                      <MessageCircle className="h-4 w-4" />
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => unfriend(friend.id)}>Unfriend</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {tab === 'followers' && (
        initialFollowers.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title="No followers yet" description="Share engaging posts and reels to grow your audience." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {initialFollowers.map((p) => (
              <Card key={p.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <Link href={`/profile/${p.username}`} className="flex items-center gap-3">
                    <Avatar src={p.avatar_url} name={p.full_name} username={p.username} />
                    <div>
                      <p className="text-sm font-semibold">{p.full_name || p.username}</p>
                      <p className="text-xs text-muted-foreground">@{p.username}</p>
                    </div>
                  </Link>
                  <Link href={`/profile/${p.username}`}><Button size="sm" variant="outline">View</Button></Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {tab === 'following' && (
        following.length === 0 ? (
          <EmptyState icon={<Users className="h-6 w-6" />} title="Not following anyone yet" description="Follow creators to customize your Following feed." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {following.map((p) => (
              <Card key={p.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <Link href={`/profile/${p.username}`} className="flex items-center gap-3">
                    <Avatar src={p.avatar_url} name={p.full_name} username={p.username} />
                    <div>
                      <p className="text-sm font-semibold">{p.full_name || p.username}</p>
                      <p className="text-xs text-muted-foreground">@{p.username}</p>
                    </div>
                  </Link>
                  <Button size="sm" variant="outline" onClick={() => unfollow(p.id)}>Unfollow</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}

      {tab === 'discover' && (
        suggestions.length === 0 ? (
          <EmptyState icon={<UserPlus className="h-6 w-6" />} title="No new suggestions right now" description="Check back later as more people join ADX Connect." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {suggestions.map((p) => (
              <Card key={p.id}>
                <CardContent className="flex items-center justify-between gap-3 p-4">
                  <Link href={`/profile/${p.username}`} className="flex min-w-0 items-center gap-3">
                    <Avatar src={p.avatar_url} name={p.full_name} username={p.username} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{p.full_name || p.username}</p>
                      <p className="truncate text-xs text-muted-foreground">@{p.username}</p>
                    </div>
                  </Link>
                  <Button size="sm" onClick={() => sendRequest(p)}>
                    <UserPlus className="h-3.5 w-3.5" /> Add
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )
      )}
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Users,
  Shield,
  Megaphone,
  Flag,
  UserPlus,
  LogOut,
  Check,
  X,
  Trash2,
  Loader2,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { formatRelativeTime } from '@/lib/utils';
import type { Group, Profile } from '@/types/database';

interface GroupMemberItem {
  id: string;
  user_id: string;
  role: 'owner' | 'moderator' | 'member';
  status: 'active' | 'pending' | 'banned';
  profile?: Profile;
}

interface GroupPostItem {
  id: string;
  group_id: string;
  author_id: string;
  content: string;
  is_announcement: boolean;
  created_at: string;
  author?: Profile;
  comments?: Array<{ id: string; content: string; created_at: string; author?: Profile }>;
}

export function GroupDetailClient({
  currentUserId,
  initialGroup,
  initialMembers,
  initialPosts,
}: {
  currentUserId: string;
  initialGroup: Group;
  initialMembers: GroupMemberItem[];
  initialPosts: GroupPostItem[];
}) {
  const { toast } = useToast();
  const [group, setGroup] = useState(initialGroup);
  const [members, setMembers] = useState(initialMembers);
  const [posts, setPosts] = useState(initialPosts);
  const [tab, setTab] = useState<'feed' | 'members'>('feed');
  const [postText, setPostText] = useState('');
  const [isAnnouncement, setIsAnnouncement] = useState(false);
  const [posting, setPosting] = useState(false);
  const [commentMap, setCommentMap] = useState<Record<string, string>>({});

  const myMembership = members.find((m) => m.user_id === currentUserId) ?? null;
  const isActiveMember = myMembership?.status === 'active';
  const isModerator =
    myMembership?.status === 'active' &&
    (myMembership.role === 'owner' || myMembership.role === 'moderator');

  const handleJoinOrLeave = async () => {
    const supabase = createClient();
    if (!supabase) return;
    if (myMembership) {
      await supabase
        .from('group_members')
        .delete()
        .eq('group_id', group.id)
        .eq('user_id', currentUserId);
      setMembers((prev) => prev.filter((m) => m.user_id !== currentUserId));
      if (myMembership.status === 'active') {
        setGroup((g) => ({ ...g, members_count: Math.max(0, g.members_count - 1) }));
      }
      toast({ title: 'Left community', tone: 'info' });
    } else {
      const status = group.privacy === 'private' ? 'pending' : 'active';
      const { data, error } = await supabase
        .from('group_members')
        .insert({ group_id: group.id, user_id: currentUserId, role: 'member', status })
        .select('*, profile:profiles(*)')
        .single();
      if (error || !data) {
        toast({ title: 'Could not join', description: error?.message, tone: 'error' });
        return;
      }
      setMembers((prev) => [...prev, data as GroupMemberItem]);
      if (status === 'active') {
        setGroup((g) => ({ ...g, members_count: g.members_count + 1 }));
      }
      toast({
        title: status === 'pending' ? 'Join request sent' : 'Joined community!',
        tone: 'success',
      });
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postText.trim()) return;
    const supabase = createClient();
    if (!supabase) return;
    setPosting(true);
    const { data, error } = await supabase
      .from('group_posts')
      .insert({
        group_id: group.id,
        author_id: currentUserId,
        content: postText.trim(),
        is_announcement: isModerator ? isAnnouncement : false,
      })
      .select('*, author:profiles(*)')
      .single();
    setPosting(false);
    if (error || !data) {
      toast({ title: 'Could not publish', description: error?.message, tone: 'error' });
      return;
    }
    setPosts((prev) => [{ ...(data as GroupPostItem), comments: [] }, ...prev]);
    setPostText('');
    setIsAnnouncement(false);
  };

  const handleAddComment = async (groupPostId: string) => {
    const content = commentMap[groupPostId]?.trim();
    if (!content) return;
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase
      .from('group_post_comments')
      .insert({ group_post_id: groupPostId, author_id: currentUserId, content })
      .select('*, author:profiles(*)')
      .single();
    if (error || !data) return;
    setPosts((prev) =>
      prev.map((p) =>
        p.id === groupPostId
          ? { ...p, comments: [...(p.comments ?? []), data as NonNullable<GroupPostItem['comments']>[number]] }
          : p
      )
    );
    setCommentMap((prev) => ({ ...prev, [groupPostId]: '' }));
  };

  const handleDeletePost = async (postId: string) => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('group_posts').delete().eq('id', postId);
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleMemberDecision = async (memberId: string, nextStatus: 'active' | 'remove') => {
    const supabase = createClient();
    if (!supabase) return;
    if (nextStatus === 'remove') {
      await supabase.from('group_members').delete().eq('id', memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
    } else {
      await supabase.from('group_members').update({ status: 'active' }).eq('id', memberId);
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, status: 'active' } : m))
      );
      setGroup((g) => ({ ...g, members_count: g.members_count + 1 }));
    }
  };

  const handlePromoteMod = async (memberId: string) => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('group_members').update({ role: 'moderator' }).eq('id', memberId);
    setMembers((prev) =>
      prev.map((m) => (m.id === memberId ? { ...m, role: 'moderator' } : m))
    );
    toast({ title: 'Promoted to moderator', tone: 'success' });
  };

  const handleReportGroup = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('reports').insert({
      reporter_id: currentUserId,
      target_type: 'group',
      target_id: group.id,
      reason: 'Community policy concern',
    });
    toast({ title: 'Group reported for admin review', tone: 'success' });
  };

  const activeMembers = members.filter((m) => m.status === 'active');
  const pendingMembers = members.filter((m) => m.status === 'pending');

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl border border-border bg-card/90">
        <div className="h-40 w-full bg-gradient-to-r from-brand-green/40 via-brand-blue/40 to-brand-cyan/30">
          {group.cover_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={group.cover_url} alt={group.name} className="h-full w-full object-cover" />
          )}
        </div>
        <div className="flex flex-wrap items-start justify-between gap-4 p-5">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold">{group.name}</h1>
              <Badge variant="outline">{group.privacy}</Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {group.members_count} members • {group.category}
            </p>
            <p className="mt-2 max-w-2xl text-sm text-foreground/90">{group.description}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant={myMembership ? 'outline' : 'default'}
              size="sm"
              onClick={handleJoinOrLeave}
              disabled={myMembership?.role === 'owner'}
            >
              {myMembership?.role === 'owner' ? (
                'Group Owner'
              ) : myMembership?.status === 'pending' ? (
                'Pending Approval (Cancel)'
              ) : myMembership ? (
                <><LogOut className="h-4 w-4" /> Leave</>
              ) : (
                <><UserPlus className="h-4 w-4" /> Join Group</>
              )}
            </Button>
            <Button size="icon" variant="ghost" onClick={handleReportGroup} title="Report group">
              <Flag className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        <Button size="sm" variant={tab === 'feed' ? 'default' : 'outline'} onClick={() => setTab('feed')}>
          Discussions ({posts.length})
        </Button>
        <Button size="sm" variant={tab === 'members' ? 'default' : 'outline'} onClick={() => setTab('members')}>
          Members ({activeMembers.length})
        </Button>
      </div>

      {tab === 'feed' && (
        <div className="space-y-4">
          {isActiveMember && (
            <form onSubmit={handleCreatePost} className="space-y-3 rounded-2xl border border-border bg-card p-4">
              <Textarea
                value={postText}
                onChange={(e) => setPostText(e.target.value)}
                placeholder="Share an update with this community..."
              />
              <div className="flex items-center justify-between">
                {isModerator ? (
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={isAnnouncement}
                      onChange={(e) => setIsAnnouncement(e.target.checked)}
                    />
                    <span>Pin as group announcement</span>
                  </label>
                ) : (
                  <span />
                )}
                <Button type="submit" size="sm" disabled={posting || !postText.trim()}>
                  {posting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Post to Group
                </Button>
              </div>
            </form>
          )}

          {posts.length === 0 ? (
            <EmptyState
              icon={<Users className="h-6 w-6" />}
              title="No group discussions yet"
              description={isActiveMember ? 'Start the first discussion above.' : 'Join the community to post.'}
            />
          ) : (
            posts.map((post) => (
              <Card key={post.id} className={post.is_announcement ? 'border-brand-cyan/40' : ''}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-center justify-between">
                    <Link href={`/profile/${post.author?.username}`} className="flex items-center gap-2.5">
                      <Avatar src={post.author?.avatar_url} name={post.author?.full_name} username={post.author?.username} size="sm" />
                      <div>
                        <p className="text-sm font-semibold">{post.author?.full_name || post.author?.username}</p>
                        <p className="text-[11px] text-muted-foreground">{formatRelativeTime(post.created_at)}</p>
                      </div>
                    </Link>
                    <div className="flex items-center gap-2">
                      {post.is_announcement && (
                        <Badge variant="default">
                          <Megaphone className="h-3 w-3" /> Announcement
                        </Badge>
                      )}
                      {(post.author_id === currentUserId || isModerator) && (
                        <Button size="icon" variant="ghost" onClick={() => handleDeletePost(post.id)}>
                          <Trash2 className="h-4 w-4 text-red-400" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{post.content}</p>

                  {post.comments && post.comments.length > 0 && (
                    <div className="space-y-1.5 border-t border-border pt-2">
                      {post.comments.map((c) => (
                        <div key={c.id} className="rounded-xl bg-secondary/40 px-3 py-2 text-xs">
                          <strong>{c.author?.full_name || c.author?.username}:</strong> {c.content}
                        </div>
                      ))}
                    </div>
                  )}

                  {isActiveMember && (
                    <div className="flex gap-2 pt-1">
                      <Input
                        value={commentMap[post.id] || ''}
                        onChange={(e) => setCommentMap((prev) => ({ ...prev, [post.id]: e.target.value }))}
                        placeholder="Write a comment..."
                        className="h-8 text-xs"
                      />
                      <Button size="sm" variant="secondary" onClick={() => handleAddComment(post.id)}>
                        Comment
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'members' && (
        <div className="space-y-4">
          {isModerator && pendingMembers.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-brand-cyan">
                Pending Join Requests ({pendingMembers.length})
              </p>
              {pendingMembers.map((m) => (
                <Card key={m.id}>
                  <CardContent className="flex items-center justify-between p-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar src={m.profile?.avatar_url} name={m.profile?.full_name} username={m.profile?.username} size="sm" />
                      <span className="text-sm font-semibold">{m.profile?.full_name || m.profile?.username}</span>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleMemberDecision(m.id, 'active')}>
                        <Check className="h-4 w-4" /> Approve
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleMemberDecision(m.id, 'remove')}>
                        <X className="h-4 w-4" /> Reject
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            {activeMembers.map((m) => (
              <Card key={m.id}>
                <CardContent className="flex items-center justify-between gap-2 p-3">
                  <Link href={`/profile/${m.profile?.username}`} className="flex items-center gap-2.5">
                    <Avatar src={m.profile?.avatar_url} name={m.profile?.full_name} username={m.profile?.username} size="sm" />
                    <div>
                      <p className="text-sm font-semibold">{m.profile?.full_name || m.profile?.username}</p>
                      <p className="text-xs text-muted-foreground">{m.role}</p>
                    </div>
                  </Link>
                  {isModerator && m.user_id !== currentUserId && m.role !== 'owner' && (
                    <div className="flex gap-1">
                      {m.role === 'member' && (
                        <Button size="sm" variant="ghost" onClick={() => handlePromoteMod(m.id)} title="Promote to moderator">
                          <Shield className="h-3.5 w-3.5 text-brand-cyan" />
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => handleMemberDecision(m.id, 'remove')} title="Remove">
                        <X className="h-3.5 w-3.5 text-red-400" />
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

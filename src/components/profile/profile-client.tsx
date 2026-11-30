'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  MapPin,
  Link2,
  Calendar,
  UserPlus,
  UserCheck,
  UserMinus,
  MessageCircle,
  Share2,
  Flag,
  Ban,
  Edit3,
  Camera,
  CheckCircle2,
  Lock,
  Loader2,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { PostCard } from '@/components/feed/post-card';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { sanitizeExternalUrl, validateUploadFile } from '@/lib/security/validation';
import type { Post, Profile } from '@/types/database';

interface ProfileClientProps {
  initialProfile: Profile;
  currentUserId: string;
  initialPosts: Post[];
  initialIsFollowing: boolean;
  initialFriendStatus: 'none' | 'friends' | 'sent' | 'received';
  initialRequestId: string | null;
  initialIsBlocked: boolean;
}

export function ProfileClient({
  initialProfile,
  currentUserId,
  initialPosts,
  initialIsFollowing,
  initialFriendStatus,
  initialRequestId,
  initialIsBlocked,
}: ProfileClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [posts, setPosts] = useState<Post[]>(initialPosts);
  const [isFollowing, setIsFollowing] = useState(initialIsFollowing);
  const [friendStatus, setFriendStatus] = useState(initialFriendStatus);
  const [requestId, setRequestId] = useState(initialRequestId);
  const [isBlocked, setIsBlocked] = useState(initialIsBlocked);
  const [activeTab, setActiveTab] = useState<'posts' | 'media'>('posts');

  // Edit Profile Modal
  const [editOpen, setEditOpen] = useState(false);
  const [fullName, setFullName] = useState(profile.full_name);
  const [bio, setBio] = useState(profile.bio);
  const [location, setLocation] = useState(profile.location || '');
  const [website, setWebsite] = useState(profile.website || '');
  const [isPrivate, setIsPrivate] = useState(profile.is_private);
  const [saving, setSaving] = useState(false);

  // Report Modal
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Impersonation or fake account');
  const [reportDetails, setReportDetails] = useState('');

  const isOwnProfile = profile.id === currentUserId;

  const toggleFollow = async () => {
    const supabase = createClient();
    if (!supabase) return;
    if (isFollowing) {
      await supabase
        .from('follows')
        .delete()
        .eq('follower_id', currentUserId)
        .eq('following_id', profile.id);
      setIsFollowing(false);
      setProfile((p) => ({ ...p, followers_count: Math.max(0, p.followers_count - 1) }));
    } else {
      await supabase
        .from('follows')
        .insert({ follower_id: currentUserId, following_id: profile.id });
      setIsFollowing(true);
      setProfile((p) => ({ ...p, followers_count: p.followers_count + 1 }));
    }
  };

  const handleFriendAction = async () => {
    const supabase = createClient();
    if (!supabase) return;

    if (friendStatus === 'none') {
      const { data, error } = await supabase
        .from('friend_requests')
        .upsert(
          { sender_id: currentUserId, receiver_id: profile.id, status: 'pending' },
          { onConflict: 'sender_id,receiver_id' }
        )
        .select('id')
        .single();
      if (error) {
        toast({ title: 'Request failed', description: error.message, tone: 'error' });
        return;
      }
      await supabase.from('notifications').insert({
        recipient_id: profile.id,
        actor_id: currentUserId,
        type: 'friend_request',
        entity_type: 'profile',
        entity_id: currentUserId,
        title: 'sent you a friend request',
        link_url: '/friends',
      });
      setFriendStatus('sent');
      setRequestId(data?.id ?? null);
      toast({ title: 'Friend request sent', tone: 'success' });
    } else if (friendStatus === 'sent' && requestId) {
      await supabase.rpc('respond_friend_request', { request_id: requestId, action: 'cancel' });
      setFriendStatus('none');
      setRequestId(null);
      toast({ title: 'Friend request cancelled', tone: 'info' });
    } else if (friendStatus === 'received' && requestId) {
      await supabase.rpc('respond_friend_request', { request_id: requestId, action: 'accept' });
      setFriendStatus('friends');
      setProfile((p) => ({ ...p, friends_count: p.friends_count + 1 }));
      toast({ title: 'Friend request accepted', tone: 'success' });
    } else if (friendStatus === 'friends') {
      await supabase.rpc('remove_friendship', { target_friend_id: profile.id });
      setFriendStatus('none');
      setProfile((p) => ({ ...p, friends_count: Math.max(0, p.friends_count - 1) }));
      toast({ title: 'Removed from friends', tone: 'info' });
    }
  };

  const handleMessage = async () => {
    const supabase = createClient();
    if (!supabase) return;
    const { data, error } = await supabase.rpc('get_or_create_direct_conversation', {
      other_user_id: profile.id,
    });
    if (error || !data) {
      toast({ title: 'Cannot start chat', description: error?.message, tone: 'error' });
      return;
    }
    router.push(`/messages?c=${data}`);
  };

  const handleBlock = async () => {
    const supabase = createClient();
    if (!supabase) return;
    if (isBlocked) {
      await supabase
        .from('user_blocks')
        .delete()
        .eq('blocker_id', currentUserId)
        .eq('blocked_id', profile.id);
      setIsBlocked(false);
      toast({ title: 'User unblocked', tone: 'info' });
    } else {
      await supabase
        .from('user_blocks')
        .insert({ blocker_id: currentUserId, blocked_id: profile.id });
      setIsBlocked(true);
      toast({ title: 'User blocked', tone: 'info' });
    }
  };

  const handleShareProfile = async () => {
    await navigator.clipboard.writeText(`${window.location.origin}/profile/${profile.username}`);
    toast({ title: 'Profile link copied', tone: 'success' });
  };

  const handleUploadImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'avatar' | 'cover'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateUploadFile(file, kind);
    if (!check.valid) {
      toast({ title: 'Invalid file', description: check.error, tone: 'error' });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    const bucket = kind === 'avatar' ? 'avatars' : 'covers';
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${currentUserId}/${kind}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from(bucket).upload(path, file, { upsert: true });
    if (error) {
      toast({ title: 'Upload failed', description: error.message, tone: 'error' });
      return;
    }
    const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
    const updateCol = kind === 'avatar' ? { avatar_url: pub.publicUrl } : { cover_url: pub.publicUrl };
    await supabase.from('profiles').update(updateCol).eq('id', currentUserId);
    setProfile((p) => ({ ...p, ...updateCol }));
    toast({ title: `${kind === 'avatar' ? 'Profile photo' : 'Cover photo'} updated`, tone: 'success' });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;
    setSaving(true);
    const cleanWeb = sanitizeExternalUrl(website);
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: fullName.trim(),
        bio: bio.trim(),
        location: location.trim() || null,
        website: cleanWeb,
        is_private: isPrivate,
      })
      .eq('id', currentUserId);
    setSaving(false);
    if (error) {
      toast({ title: 'Update failed', description: error.message, tone: 'error' });
      return;
    }
    setProfile((p) => ({
      ...p,
      full_name: fullName.trim(),
      bio: bio.trim(),
      location: location.trim() || null,
      website: cleanWeb,
      is_private: isPrivate,
    }));
    setEditOpen(false);
    toast({ title: 'Profile updated', tone: 'success' });
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('reports').insert({
      reporter_id: currentUserId,
      target_type: 'user',
      target_id: profile.id,
      reason: reportReason,
      details: reportDetails.trim() || null,
    });
    setReportOpen(false);
    setReportDetails('');
    toast({ title: 'Profile reported for review', tone: 'success' });
  };

  const mediaPosts = posts.filter((p) => p.media && p.media.length > 0);
  const displayedPosts = activeTab === 'posts' ? posts : mediaPosts;

  return (
    <div className="space-y-5">
      {/* Cover & Header Card */}
      <div className="overflow-hidden rounded-2xl border border-border bg-card/90 shadow-adx-card">
        <div className="relative h-44 w-full bg-gradient-to-r from-brand-green/40 via-brand-blue/40 to-brand-cyan/30 sm:h-56">
          {profile.cover_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={profile.cover_url} alt="Cover" className="h-full w-full object-cover" />
          )}
          {isOwnProfile && (
            <label className="absolute bottom-3 right-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-black/65 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md hover:bg-black/80">
              <Camera className="h-3.5 w-3.5" />
              <span>Change Cover</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleUploadImage(e, 'cover')}
              />
            </label>
          )}
        </div>

        <div className="px-5 pb-5">
          <div className="-mt-12 flex flex-wrap items-end justify-between gap-4">
            <div className="relative">
              <Avatar
                src={profile.avatar_url}
                name={profile.full_name}
                username={profile.username}
                size="xl"
                ring
                className="border-4 border-card rounded-full"
              />
              {isOwnProfile && (
                <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-brand-cyan text-brand-black shadow-md hover:brightness-110">
                  <Camera className="h-4 w-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadImage(e, 'avatar')}
                  />
                </label>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {isOwnProfile ? (
                <Button size="sm" variant="secondary" onClick={() => setEditOpen(true)}>
                  <Edit3 className="h-4 w-4" /> Edit Profile
                </Button>
              ) : (
                <>
                  <Button size="sm" variant={isFollowing ? 'secondary' : 'default'} onClick={toggleFollow}>
                    {isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                    {isFollowing ? 'Following' : 'Follow'}
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleFriendAction}>
                    {friendStatus === 'friends' && <><UserMinus className="h-4 w-4" /> Unfriend</>}
                    {friendStatus === 'sent' && 'Cancel Request'}
                    {friendStatus === 'received' && 'Accept Friend'}
                    {friendStatus === 'none' && 'Add Friend'}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={handleMessage}>
                    <MessageCircle className="h-4 w-4" /> Message
                  </Button>
                  <Button size="icon" variant="ghost" onClick={handleBlock} title={isBlocked ? 'Unblock' : 'Block user'}>
                    <Ban className={`h-4 w-4 ${isBlocked ? 'text-red-400' : ''}`} />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setReportOpen(true)} title="Report profile">
                    <Flag className="h-4 w-4" />
                  </Button>
                </>
              )}
              <Button size="icon" variant="ghost" onClick={handleShareProfile} title="Share profile">
                <Share2 className="h-4 w-4" />
              </Button>
            </div>
          </div>

          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold">{profile.full_name || profile.username}</h1>
              {profile.is_verified && <CheckCircle2 className="h-5 w-5 text-brand-cyan" />}
              {profile.is_private && (
                <Badge variant="outline">
                  <Lock className="h-3 w-3" /> Private
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground">@{profile.username}</p>
            {profile.bio && <p className="max-w-2xl text-sm leading-relaxed">{profile.bio}</p>}

            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground">
              {profile.location && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-brand-cyan" /> {profile.location}
                </span>
              )}
              {profile.website && (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-brand-cyan hover:underline"
                >
                  <Link2 className="h-3.5 w-3.5" /> {profile.website.replace(/^https?:\/\//, '')}
                </a>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> Joined{' '}
                {new Date(profile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-3 text-sm">
              <span><strong>{profile.followers_count}</strong> <span className="text-muted-foreground">Followers</span></span>
              <span><strong>{profile.following_count}</strong> <span className="text-muted-foreground">Following</span></span>
              <span><strong>{profile.friends_count}</strong> <span className="text-muted-foreground">Friends</span></span>
              <span><strong>{profile.posts_count}</strong> <span className="text-muted-foreground">Posts</span></span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 rounded-2xl border border-border bg-card/80 p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('posts')}
          className={`flex-1 rounded-xl py-2 text-xs font-semibold transition ${
            activeTab === 'posts' ? 'bg-adx-gradient text-white' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Posts ({posts.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('media')}
          className={`flex-1 rounded-xl py-2 text-xs font-semibold transition ${
            activeTab === 'media' ? 'bg-adx-gradient text-white' : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Media ({mediaPosts.length})
        </button>
      </div>

      {/* Posts List */}
      {profile.is_private && !isOwnProfile && friendStatus !== 'friends' ? (
        <EmptyState
          icon={<Lock className="h-6 w-6" />}
          title="This profile is private"
          description="Become friends with this user to view their private posts."
        />
      ) : displayedPosts.length === 0 ? (
        <EmptyState
          icon={<Edit3 className="h-6 w-6" />}
          title="No posts yet"
          description={isOwnProfile ? 'Share your first update from your Home feed.' : 'This creator has not posted yet.'}
        />
      ) : (
        <div className="space-y-4">
          {displayedPosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={currentUserId}
              onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
              onUpdate={(updated) => setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))}
            />
          ))}
        </div>
      )}

      {/* Edit Profile Modal */}
      <Dialog open={editOpen} onClose={() => setEditOpen(false)} title="Edit Profile">
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-brand-secondary">Full Name</label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-brand-secondary">Bio</label>
            <Textarea value={bio} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-brand-secondary">Location</label>
              <Input value={location} onChange={(e) => setLocation(e.target.value)} />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-brand-secondary">Website</label>
              <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://..." />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)} />
            <span>Private account (only friends can see profile posts)</span>
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Report Modal */}
      <Dialog open={reportOpen} onClose={() => setReportOpen(false)} title="Report User">
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <Input value={reportReason} onChange={(e) => setReportReason(e.target.value)} />
          <Textarea
            value={reportDetails}
            onChange={(e) => setReportDetails(e.target.value)}
            placeholder="Describe the issue..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button type="submit" variant="destructive">Submit Report</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

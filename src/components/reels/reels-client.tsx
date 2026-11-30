'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Film, Heart, MessageCircle, Share2, Bookmark, Eye, Plus, Loader2 } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { validateUploadFile } from '@/lib/security/validation';
import { extractHashtags, formatCount } from '@/lib/utils';
import type { Post, Profile } from '@/types/database';

export function ReelsClient({
  currentUserId,
  currentProfile,
  initialReels,
}: {
  currentUserId: string;
  currentProfile: Profile | null;
  initialReels: Post[];
}) {
  const { toast } = useToast();
  const [reels, setReels] = useState<Post[]>(initialReels);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [commentText, setCommentText] = useState<Record<string, string>>({});

  const handleUploadReel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoFile) return;
    const check = validateUploadFile(videoFile, 'reel');
    if (!check.valid) {
      toast({ title: 'Invalid video', description: check.error, tone: 'error' });
      return;
    }

    const supabase = createClient();
    if (!supabase) return;
    setUploading(true);
    try {
      const ext = videoFile.name.split('.').pop() || 'mp4';
      const path = `${currentUserId}/reel-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('reels').upload(path, videoFile);
      if (upErr) throw new Error(upErr.message);

      const { data: pub } = supabase.storage.from('reels').getPublicUrl(path);
      const { data: post, error: postErr } = await supabase
        .from('posts')
        .insert({
          author_id: currentUserId,
          content: caption.trim(),
          visibility: 'public',
          post_type: 'reel',
          hashtags: extractHashtags(caption),
        })
        .select('*')
        .single();
      if (postErr || !post) throw new Error(postErr?.message || 'Could not save reel');

      const { data: media } = await supabase
        .from('post_media')
        .insert({
          post_id: post.id,
          media_url: pub.publicUrl,
          storage_path: path,
          media_type: 'video',
          sort_order: 0,
        })
        .select('*')
        .single();

      setReels((prev) => [
        {
          ...(post as Post),
          author: currentProfile ?? undefined,
          media: media ? [media as never] : [],
          liked_by_me: false,
          saved_by_me: false,
        },
        ...prev,
      ]);
      setUploadOpen(false);
      setCaption('');
      setVideoFile(null);
      toast({ title: 'Reel published!', tone: 'success' });
    } catch (err) {
      toast({
        title: 'Reel upload failed',
        description: err instanceof Error ? err.message : 'Unexpected error',
        tone: 'error',
      });
    } finally {
      setUploading(false);
    }
  };

  const toggleLike = async (reel: Post) => {
    const supabase = createClient();
    if (!supabase) return;
    const nextLiked = !reel.liked_by_me;
    setReels((prev) =>
      prev.map((r) =>
        r.id === reel.id
          ? {
              ...r,
              liked_by_me: nextLiked,
              likes_count: Math.max(0, r.likes_count + (nextLiked ? 1 : -1)),
            }
          : r
      )
    );
    if (nextLiked) {
      await supabase.from('likes').insert({ user_id: currentUserId, post_id: reel.id });
    } else {
      await supabase.from('likes').delete().eq('user_id', currentUserId).eq('post_id', reel.id);
    }
  };

  const toggleSave = async (reel: Post) => {
    const supabase = createClient();
    if (!supabase) return;
    const nextSaved = !reel.saved_by_me;
    setReels((prev) => prev.map((r) => (r.id === reel.id ? { ...r, saved_by_me: nextSaved } : r)));
    if (nextSaved) {
      await supabase.from('saved_posts').insert({ user_id: currentUserId, post_id: reel.id });
      toast({ title: 'Reel saved', tone: 'success' });
    } else {
      await supabase.from('saved_posts').delete().eq('user_id', currentUserId).eq('post_id', reel.id);
    }
  };

  const submitComment = async (reel: Post) => {
    const text = commentText[reel.id]?.trim();
    if (!text) return;
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('comments').insert({ post_id: reel.id, author_id: currentUserId, content: text });
    setReels((prev) =>
      prev.map((r) => (r.id === reel.id ? { ...r, comments_count: r.comments_count + 1 } : r))
    );
    setCommentText((prev) => ({ ...prev, [reel.id]: '' }));
    toast({ title: 'Comment posted', tone: 'success' });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Film className="h-6 w-6 text-brand-cyan" /> Short Videos & Reels
          </h1>
          <p className="text-sm text-muted-foreground">Vertical creator videos across ADX Connect.</p>
        </div>
        <Button onClick={() => setUploadOpen(true)}>
          <Plus className="h-4 w-4" /> Upload Reel
        </Button>
      </div>

      {reels.length === 0 ? (
        <EmptyState
          icon={<Film className="h-6 w-6" />}
          title="No reels uploaded yet"
          description="Upload the first short vertical video to start the ADX Connect Reels feed."
          action={<Button onClick={() => setUploadOpen(true)}>Upload First Reel</Button>}
        />
      ) : (
        <div className="mx-auto max-w-md space-y-6 snap-y snap-mandatory">
          {reels.map((reel) => {
            const videoUrl = reel.media?.[0]?.media_url;
            return (
              <div
                key={reel.id}
                className="snap-start overflow-hidden rounded-3xl border border-border bg-black shadow-adx-card"
              >
                <div className="relative aspect-[9/14] w-full bg-black">
                  {videoUrl ? (
                    <video
                      src={videoUrl}
                      controls
                      playsInline
                      preload="metadata"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                      Video unavailable
                    </div>
                  )}

                  <div className="absolute right-3 bottom-20 flex flex-col items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleLike(reel)}
                      className="flex flex-col items-center rounded-full bg-black/55 p-2.5 text-white backdrop-blur"
                    >
                      <Heart className={`h-5 w-5 ${reel.liked_by_me ? 'fill-rose-500 text-rose-500' : ''}`} />
                      <span className="mt-0.5 text-[10px]">{formatCount(reel.likes_count)}</span>
                    </button>
                    <div className="flex flex-col items-center rounded-full bg-black/55 p-2.5 text-white backdrop-blur">
                      <MessageCircle className="h-5 w-5" />
                      <span className="mt-0.5 text-[10px]">{formatCount(reel.comments_count)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSave(reel)}
                      className="flex flex-col items-center rounded-full bg-black/55 p-2.5 text-white backdrop-blur"
                    >
                      <Bookmark className={`h-5 w-5 ${reel.saved_by_me ? 'fill-brand-cyan text-brand-cyan' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(`${window.location.origin}/reels?id=${reel.id}`);
                        toast({ title: 'Reel link copied', tone: 'success' });
                      }}
                      className="flex flex-col items-center rounded-full bg-black/55 p-2.5 text-white backdrop-blur"
                    >
                      <Share2 className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 bg-card p-4">
                  <div className="flex items-center justify-between">
                    <Link href={`/profile/${reel.author?.username}`} className="flex items-center gap-2.5">
                      <Avatar src={reel.author?.avatar_url} name={reel.author?.full_name} username={reel.author?.username} size="sm" />
                      <span className="text-sm font-bold">@{reel.author?.username}</span>
                    </Link>
                    <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                      <Eye className="h-3.5 w-3.5" /> {reel.views_count}
                    </span>
                  </div>
                  {reel.content && <p className="text-xs text-foreground/90">{reel.content}</p>}
                  <div className="flex gap-2">
                    <Input
                      value={commentText[reel.id] || ''}
                      onChange={(e) => setCommentText((prev) => ({ ...prev, [reel.id]: e.target.value }))}
                      placeholder="Add a comment..."
                      className="h-8 text-xs"
                    />
                    <Button size="sm" variant="secondary" onClick={() => submitComment(reel)}>
                      Post
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={uploadOpen} onClose={() => setUploadOpen(false)} title="Upload Short Video / Reel">
        <form onSubmit={handleUploadReel} className="space-y-4">
          <Input
            type="file"
            accept="video/mp4,video/webm,video/quicktime"
            onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
          />
          <Textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Describe your reel and add #hashtags..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!videoFile || uploading}>
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
              Publish Reel
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

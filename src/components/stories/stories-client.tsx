'use client';

import React, { useState } from 'react';
import { Plus, Eye, Trash2, Send, ChevronLeft, ChevronRight, CircleDot, Loader2 } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { validateUploadFile } from '@/lib/security/validation';
import { formatRelativeTime } from '@/lib/utils';
import type { Profile, Story } from '@/types/database';

export function StoriesClient({
  currentUserId,
  currentProfile,
  initialStories,
}: {
  currentUserId: string;
  currentProfile: Profile | null;
  initialStories: Story[];
}) {
  const { toast } = useToast();
  const [stories, setStories] = useState<Story[]>(initialStories);
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [replyText, setReplyText] = useState('');

  const activeStory = stories[activeIndex] ?? null;

  const recordView = async (story: Story) => {
    const supabase = createClient();
    if (!supabase || story.author_id === currentUserId) return;
    await supabase
      .from('story_views')
      .upsert({ story_id: story.id, viewer_id: currentUserId }, { onConflict: 'story_id,viewer_id' });
  };

  const handleSelectStory = (idx: number) => {
    setActiveIndex(idx);
    if (stories[idx]) recordView(stories[idx]);
  };

  const handleUploadStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const check = validateUploadFile(file, 'story');
    if (!check.valid) {
      toast({ title: 'Invalid story file', description: check.error, tone: 'error' });
      return;
    }

    const supabase = createClient();
    if (!supabase) return;
    setUploading(true);
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${currentUserId}/story-${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage.from('stories').upload(path, file);
    if (upErr) {
      setUploading(false);
      toast({ title: 'Upload failed', description: upErr.message, tone: 'error' });
      return;
    }

    const { data: pub } = supabase.storage.from('stories').getPublicUrl(path);
    const mediaType = file.type.startsWith('video/') ? 'video' : 'image';
    const { data: created, error } = await supabase
      .from('stories')
      .insert({
        author_id: currentUserId,
        media_url: pub.publicUrl,
        storage_path: path,
        media_type: mediaType,
        caption: caption.trim() || null,
      })
      .select('*, author:profiles(*)')
      .single();

    setUploading(false);
    if (error || !created) {
      toast({ title: 'Could not publish story', description: error?.message, tone: 'error' });
      return;
    }

    setStories((prev) => [created as Story, ...prev]);
    setActiveIndex(0);
    setUploadOpen(false);
    setCaption('');
    setFile(null);
    toast({ title: 'Story published (expires in 24h)', tone: 'success' });
  };

  const handleReactOrReply = async (reaction?: string) => {
    if (!activeStory) return;
    const supabase = createClient();
    if (!supabase) return;

    await supabase.from('story_views').upsert(
      {
        story_id: activeStory.id,
        viewer_id: currentUserId,
        reaction: reaction ?? null,
        reply_text: replyText.trim() || null,
      },
      { onConflict: 'story_id,viewer_id' }
    );
    if (replyText.trim()) setReplyText('');
    toast({ title: reaction ? `Reacted ${reaction}` : 'Reply sent to story author', tone: 'success' });
  };

  const handleDelete = async (storyId: string) => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('stories').delete().eq('id', storyId).eq('author_id', currentUserId);
    setStories((prev) => prev.filter((s) => s.id !== storyId));
    setActiveIndex(0);
    toast({ title: 'Story deleted', tone: 'info' });
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <CircleDot className="h-6 w-6 text-brand-cyan" /> Stories
          </h1>
          <p className="text-sm text-muted-foreground">Share photos & videos that disappear after 24 hours.</p>
        </div>
        <Button onClick={() => setUploadOpen(true)}>
          <Plus className="h-4 w-4" /> Create Story
        </Button>
      </div>

      {stories.length === 0 ? (
        <EmptyState
          icon={<CircleDot className="h-6 w-6" />}
          title="No active stories right now"
          description="Post an image or short video story — it automatically expires in 24 hours."
          action={<Button onClick={() => setUploadOpen(true)}>Upload Your Story</Button>}
        />
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Story Thumbnails */}
          <div className="flex gap-2.5 overflow-x-auto lg:col-span-4 lg:flex-col">
            {stories.map((story, idx) => (
              <button
                key={story.id}
                type="button"
                onClick={() => handleSelectStory(idx)}
                className={`flex shrink-0 items-center gap-3 rounded-2xl border p-3 text-left transition ${
                  idx === activeIndex ? 'border-brand-cyan bg-brand-cyan/10' : 'border-border bg-card hover:bg-secondary/50'
                }`}
              >
                <div className="rounded-full p-[2px] adx-story-ring">
                  <Avatar
                    src={story.author?.avatar_url}
                    name={story.author?.full_name}
                    username={story.author?.username}
                    size="sm"
                  />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">
                    {story.author?.full_name || story.author?.username || currentProfile?.username}
                  </p>
                  <p className="text-xs text-muted-foreground">{formatRelativeTime(story.created_at)}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Story Viewer */}
          {activeStory && (
            <div className="relative overflow-hidden rounded-3xl border border-border bg-black lg:col-span-8">
              <div className="flex items-center justify-between bg-gradient-to-b from-black/80 to-transparent p-4">
                <div className="flex items-center gap-3">
                  <Avatar
                    src={activeStory.author?.avatar_url}
                    name={activeStory.author?.full_name}
                    username={activeStory.author?.username}
                    size="sm"
                  />
                  <div>
                    <p className="text-sm font-bold text-white">
                      {activeStory.author?.full_name || activeStory.author?.username}
                    </p>
                    <p className="text-[11px] text-white/70">{formatRelativeTime(activeStory.created_at)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-white/80">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1">
                    <Eye className="h-3.5 w-3.5" /> {activeStory.views_count}
                  </span>
                  {activeStory.author_id === currentUserId && (
                    <Button size="icon" variant="ghost" onClick={() => handleDelete(activeStory.id)}>
                      <Trash2 className="h-4 w-4 text-red-400" />
                    </Button>
                  )}
                </div>
              </div>

              <div className="relative flex h-[440px] items-center justify-center bg-black">
                {activeStory.media_type === 'video' ? (
                  <video src={activeStory.media_url} controls autoPlay className="h-full w-full object-contain" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={activeStory.media_url} alt="Story" className="h-full w-full object-contain" />
                )}

                {activeIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => handleSelectStory(activeIndex - 1)}
                    className="absolute left-3 rounded-full bg-black/60 p-2 text-white hover:bg-black"
                    aria-label="Previous story"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}
                {activeIndex < stories.length - 1 && (
                  <button
                    type="button"
                    onClick={() => handleSelectStory(activeIndex + 1)}
                    className="absolute right-3 rounded-full bg-black/60 p-2 text-white hover:bg-black"
                    aria-label="Next story"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                )}
              </div>

              <div className="space-y-3 bg-gradient-to-t from-black/90 to-black/40 p-4">
                {activeStory.caption && <p className="text-sm text-white">{activeStory.caption}</p>}
                <div className="flex items-center gap-2">
                  {['❤️', '🔥', '👏', '🚀'].map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => handleReactOrReply(emoji)}
                      className="rounded-full bg-white/10 px-2.5 py-1 text-base hover:bg-white/20"
                    >
                      {emoji}
                    </button>
                  ))}
                  <Input
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Reply to story..."
                    className="h-9 border-white/20 bg-white/10 text-xs text-white placeholder:text-white/60"
                  />
                  <Button size="icon" onClick={() => handleReactOrReply()} disabled={!replyText.trim()}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Dialog open={uploadOpen} onClose={() => setUploadOpen(false)} title="Create Story">
        <form onSubmit={handleUploadStory} className="space-y-4">
          <Input
            type="file"
            accept="image/*,video/mp4,video/webm"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Input
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Optional caption..."
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setUploadOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!file || uploading}>
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
              Publish Story
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

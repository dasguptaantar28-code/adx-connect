'use client';

import React, { useState } from 'react';
import {
  Image as ImageIcon,
  Video,
  Link2,
  MapPin,
  Sparkles,
  Loader2,
  X,
  Globe,
  Users,
  Lock,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { AIAssistantModal } from '@/components/ai/ai-assistant-modal';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { validateUploadFile, sanitizeExternalUrl } from '@/lib/security/validation';
import { extractHashtags, extractMentions } from '@/lib/utils';
import type { Post, PostMedia, PostVisibility, Profile } from '@/types/database';

interface PostComposerProps {
  profile: Profile | null;
  onPostCreated: (post: Post) => void;
}

interface PendingMedia {
  file: File;
  previewUrl: string;
  mediaType: 'image' | 'video';
}

export function PostComposer({ profile, onPostCreated }: PostComposerProps) {
  const { toast } = useToast();
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [location, setLocation] = useState('');
  const [showLocation, setShowLocation] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkPreview, setLinkPreview] = useState<{
    url: string;
    title: string | null;
    description: string | null;
    image: string | null;
  } | null>(null);
  const [mediaFiles, setMediaFiles] = useState<PendingMedia[]>([]);
  const [posting, setPosting] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;

    const validItems: PendingMedia[] = [];
    for (const file of files.slice(0, 4)) {
      const check = validateUploadFile(file, 'post');
      if (!check.valid) {
        toast({ title: 'Invalid attachment', description: check.error, tone: 'error' });
        continue;
      }
      validItems.push({
        file,
        previewUrl: URL.createObjectURL(file),
        mediaType: file.type.startsWith('video/') ? 'video' : 'image',
      });
    }
    setMediaFiles((prev) => [...prev, ...validItems].slice(0, 4));
    e.target.value = '';
  };

  const handleFetchLinkPreview = async () => {
    const clean = sanitizeExternalUrl(linkUrl);
    if (!clean) {
      toast({ title: 'Invalid URL', description: 'Enter a valid http/https URL.', tone: 'error' });
      return;
    }
    try {
      const res = await fetch('/api/link-preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: clean }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setLinkPreview(data);
    } catch {
      setLinkPreview({ url: clean, title: clean, description: null, image: null });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.id) return;
    if (!content.trim() && mediaFiles.length === 0 && !linkPreview) {
      toast({ title: 'Write something or attach media before posting', tone: 'info' });
      return;
    }

    const supabase = createClient();
    if (!supabase) return;

    setPosting(true);
    try {
      const hashtags = extractHashtags(content);
      const mentionHandles = extractMentions(content);

      let mentionIds: string[] = [];
      if (mentionHandles.length > 0) {
        const { data: mentionedProfiles } = await supabase
          .from('profiles')
          .select('id, username')
          .in('username', mentionHandles);
        mentionIds = ((mentionedProfiles as Array<{ id: string }>) ?? []).map((p) => p.id);
      }

      const isSingleReel =
        mediaFiles.length === 1 &&
        mediaFiles[0].mediaType === 'video' &&
        hashtags.includes('reel');

      const { data: createdPost, error: postError } = await supabase
        .from('posts')
        .insert({
          author_id: profile.id,
          content: content.trim(),
          visibility,
          post_type: isSingleReel ? 'reel' : 'standard',
          location: location.trim() || null,
          link_url: linkPreview?.url ?? null,
          link_title: linkPreview?.title ?? null,
          link_description: linkPreview?.description ?? null,
          link_image: linkPreview?.image ?? null,
          hashtags,
          mentions: mentionIds,
        })
        .select('*')
        .single();

      if (postError || !createdPost) {
        throw new Error(postError?.message || 'Failed to publish post');
      }

      const uploadedMedia: PostMedia[] = [];
      for (let i = 0; i < mediaFiles.length; i++) {
        const item = mediaFiles[i];
        const ext = item.file.name.split('.').pop() || (item.mediaType === 'video' ? 'mp4' : 'jpg');
        const path = `${profile.id}/${createdPost.id}-${i}-${Date.now()}.${ext}`;
        const bucket = isSingleReel ? 'reels' : 'posts';
        const { error: upErr } = await supabase.storage.from(bucket).upload(path, item.file);
        if (upErr) {
          toast({ title: 'Media upload warning', description: upErr.message, tone: 'error' });
          continue;
        }
        const { data: pub } = supabase.storage.from(bucket).getPublicUrl(path);
        const { data: mediaRow } = await supabase
          .from('post_media')
          .insert({
            post_id: createdPost.id,
            media_url: pub.publicUrl,
            storage_path: path,
            media_type: item.mediaType,
            sort_order: i,
          })
          .select('*')
          .single();
        if (mediaRow) uploadedMedia.push(mediaRow as PostMedia);
      }

      // Send mention notifications
      if (mentionIds.length > 0) {
        const notifRows = mentionIds
          .filter((id) => id !== profile.id)
          .map((recipient_id) => ({
            recipient_id,
            actor_id: profile.id,
            type: 'mention',
            entity_type: 'post',
            entity_id: createdPost.id,
            title: 'mentioned you in a post',
            body: content.trim().slice(0, 120),
            link_url: `/home?post=${createdPost.id}`,
          }));
        if (notifRows.length > 0) {
          await supabase.from('notifications').insert(notifRows);
        }
      }

      onPostCreated({
        ...(createdPost as Post),
        author: profile,
        media: uploadedMedia,
        liked_by_me: false,
        saved_by_me: false,
      });

      setContent('');
      setLocation('');
      setShowLocation(false);
      setLinkUrl('');
      setLinkPreview(null);
      setShowLinkInput(false);
      setMediaFiles([]);
      toast({ title: 'Post published!', tone: 'success' });
    } catch (err) {
      toast({
        title: 'Could not publish post',
        description: err instanceof Error ? err.message : 'Unexpected error',
        tone: 'error',
      });
    } finally {
      setPosting(false);
    }
  };

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-border bg-card/90 p-4 shadow-adx-card"
      >
        <div className="flex gap-3">
          <Avatar
            src={profile?.avatar_url}
            name={profile?.full_name}
            username={profile?.username}
            size="md"
          />
          <div className="min-w-0 flex-1 space-y-3">
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`What's on your mind, ${profile?.full_name || profile?.username || 'creator'}? Use #hashtags or @mentions...`}
              className="min-h-[84px] resize-none border-0 bg-secondary/40 focus-visible:ring-1"
            />

            {mediaFiles.length > 0 && (
              <div className="grid grid-cols-2 gap-2">
                {mediaFiles.map((item, idx) => (
                  <div key={idx} className="relative overflow-hidden rounded-xl border border-border">
                    {item.mediaType === 'video' ? (
                      <video src={item.previewUrl} controls className="h-40 w-full bg-black object-cover" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.previewUrl} alt="Upload preview" className="h-40 w-full object-cover" />
                    )}
                    <button
                      type="button"
                      onClick={() => setMediaFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute right-2 top-2 rounded-full bg-black/70 p-1 text-white hover:bg-black"
                      aria-label="Remove attachment"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showLocation && (
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-cyan" />
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Add city or location..."
                  className="h-8 text-xs"
                />
              </div>
            )}

            {showLinkInput && (
              <div className="flex items-center gap-2">
                <Input
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://example.com/article"
                  className="h-8 text-xs"
                />
                <Button type="button" size="sm" variant="secondary" onClick={handleFetchLinkPreview}>
                  Preview
                </Button>
              </div>
            )}

            {linkPreview && (
              <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/40 p-3 text-xs">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{linkPreview.title || linkPreview.url}</p>
                  {linkPreview.description && (
                    <p className="mt-0.5 truncate text-muted-foreground">{linkPreview.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setLinkPreview(null)}
                  className="ml-2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
              <div className="flex flex-wrap items-center gap-1">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground">
                  <ImageIcon className="h-4 w-4 text-emerald-400" />
                  <span>Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleSelectFiles}
                  />
                </label>

                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground">
                  <Video className="h-4 w-4 text-brand-cyan" />
                  <span>Video</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={handleSelectFiles}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setShowLinkInput((s) => !s)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <Link2 className="h-4 w-4 text-sky-400" />
                  <span className="hidden sm:inline">Link</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLocation((s) => !s)}
                  className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  <MapPin className="h-4 w-4 text-amber-400" />
                  <span className="hidden sm:inline">Location</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAiOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-brand-cyan/10 px-2.5 py-1.5 text-xs font-semibold text-brand-cyan hover:bg-brand-cyan/20"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>AI Assist</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-xl border border-border bg-background/60 px-2 py-1 text-xs">
                  {visibility === 'public' && <Globe className="mr-1 h-3.5 w-3.5 text-brand-cyan" />}
                  {visibility === 'friends' && <Users className="mr-1 h-3.5 w-3.5 text-emerald-400" />}
                  {visibility === 'private' && <Lock className="mr-1 h-3.5 w-3.5 text-amber-400" />}
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as PostVisibility)}
                    className="bg-transparent text-xs focus:outline-none"
                    aria-label="Post visibility"
                  >
                    <option value="public" className="bg-card">Public</option>
                    <option value="friends" className="bg-card">Friends</option>
                    <option value="private" className="bg-card">Only Me</option>
                  </select>
                </div>

                <Button type="submit" size="sm" disabled={posting}>
                  {posting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Publish
                </Button>
              </div>
            </div>
          </div>
        </div>
      </form>

      <AIAssistantModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        initialTask="caption"
        initialPrompt={content}
        onApplyText={(generated) => setContent((prev) => (prev ? `${prev}\n\n${generated}` : generated))}
      />
    </>
  );
}

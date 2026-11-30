'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Heart,
  MessageCircle,
  Share2,
  Bookmark,
  MoreHorizontal,
  Trash2,
  Edit3,
  Flag,
  EyeOff,
  MapPin,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  Loader2,
  CornerDownRight,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { formatCount, formatRelativeTime } from '@/lib/utils';
import type { Comment, Post } from '@/types/database';

interface PostCardProps {
  post: Post;
  currentUserId: string;
  onDelete?: (postId: string) => void;
  onHide?: (postId: string) => void;
  onUpdate?: (post: Post) => void;
}

export function PostCard({
  post,
  currentUserId,
  onDelete,
  onHide,
  onUpdate,
}: PostCardProps) {
  const { toast } = useToast();
  const [liked, setLiked] = useState(Boolean(post.liked_by_me));
  const [likesCount, setLikesCount] = useState(post.likes_count);
  const [saved, setSaved] = useState(Boolean(post.saved_by_me));
  const [commentsCount, setCommentsCount] = useState(post.comments_count);
  const [sharesCount, setSharesCount] = useState(post.shares_count);
  const [menuOpen, setMenuOpen] = useState(false);

  // Comments state
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState<Comment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<Comment | null>(null);
  const [submittingComment, setSubmittingComment] = useState(false);

  // Edit & Report state
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('Spam or misleading');
  const [reportDetails, setReportDetails] = useState('');

  // AI Summary state
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);

  const isOwner = post.author_id === currentUserId;

  const toggleLike = async () => {
    const supabase = createClient();
    if (!supabase) return;
    const nextLiked = !liked;
    setLiked(nextLiked);
    setLikesCount((c) => Math.max(0, c + (nextLiked ? 1 : -1)));

    if (nextLiked) {
      const { error } = await supabase.from('likes').insert({ user_id: currentUserId, post_id: post.id });
      if (error) {
        setLiked(false);
        setLikesCount((c) => Math.max(0, c - 1));
      }
    } else {
      const { error } = await supabase
        .from('likes')
        .delete()
        .eq('user_id', currentUserId)
        .eq('post_id', post.id);
      if (error) {
        setLiked(true);
        setLikesCount((c) => c + 1);
      }
    }
  };

  const toggleSave = async () => {
    const supabase = createClient();
    if (!supabase) return;
    const nextSaved = !saved;
    setSaved(nextSaved);

    if (nextSaved) {
      const { error } = await supabase
        .from('saved_posts')
        .insert({ user_id: currentUserId, post_id: post.id });
      if (error) setSaved(false);
      else toast({ title: 'Saved to bookmarks', tone: 'success' });
    } else {
      const { error } = await supabase
        .from('saved_posts')
        .delete()
        .eq('user_id', currentUserId)
        .eq('post_id', post.id);
      if (error) setSaved(true);
      else toast({ title: 'Removed from saved', tone: 'info' });
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/home?post=${post.id}`;
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(url);
    }
    const supabase = createClient();
    if (supabase) {
      await supabase
        .from('posts')
        .update({ shares_count: sharesCount + 1 })
        .eq('id', post.id);
      setSharesCount((c) => c + 1);
    }
    toast({ title: 'Post link copied', tone: 'success' });
  };

  const loadComments = async () => {
    const nextOpen = !commentsOpen;
    setCommentsOpen(nextOpen);
    if (!nextOpen || comments.length > 0) return;

    const supabase = createClient();
    if (!supabase) return;
    setLoadingComments(true);
    const { data } = await supabase
      .from('comments')
      .select('*, author:profiles(*)')
      .eq('post_id', post.id)
      .order('created_at', { ascending: true });
    setComments((data as Comment[]) ?? []);
    setLoadingComments(false);
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    const supabase = createClient();
    if (!supabase) return;

    setSubmittingComment(true);
    const { data, error } = await supabase
      .from('comments')
      .insert({
        post_id: post.id,
        author_id: currentUserId,
        parent_id: replyingTo?.id ?? null,
        content: commentText.trim(),
      })
      .select('*, author:profiles(*)')
      .single();
    setSubmittingComment(false);

    if (error || !data) {
      toast({ title: 'Could not post comment', description: error?.message, tone: 'error' });
      return;
    }

    setComments((prev) => [...prev, data as Comment]);
    setCommentsCount((c) => c + 1);
    setCommentText('');
    setReplyingTo(null);
  };

  const handleSaveEdit = async () => {
    const supabase = createClient();
    if (!supabase || !editContent.trim()) return;
    const { error } = await supabase
      .from('posts')
      .update({ content: editContent.trim() })
      .eq('id', post.id)
      .eq('author_id', currentUserId);
    if (error) {
      toast({ title: 'Update failed', description: error.message, tone: 'error' });
      return;
    }
    setEditing(false);
    onUpdate?.({ ...post, content: editContent.trim() });
    toast({ title: 'Post updated', tone: 'success' });
  };

  const handleDelete = async () => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase
      .from('posts')
      .delete()
      .eq('id', post.id)
      .eq('author_id', currentUserId);
    if (error) {
      toast({ title: 'Delete failed', description: error.message, tone: 'error' });
      return;
    }
    toast({ title: 'Post deleted', tone: 'info' });
    onDelete?.(post.id);
  };

  const handleHide = async () => {
    const supabase = createClient();
    if (!supabase) return;
    await supabase.from('post_hides').insert({ user_id: currentUserId, post_id: post.id });
    setMenuOpen(false);
    onHide?.(post.id);
    toast({ title: 'Post hidden from your feed', tone: 'info' });
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from('reports').insert({
      reporter_id: currentUserId,
      target_type: 'post',
      target_id: post.id,
      reason: reportReason,
      details: reportDetails.trim() || null,
    });
    if (error) {
      toast({ title: 'Report failed', description: error.message, tone: 'error' });
      return;
    }
    setReportOpen(false);
    setReportDetails('');
    toast({ title: 'Report submitted for moderation review', tone: 'success' });
  };

  const handleSummarize = async () => {
    if (!post.content) return;
    setSummarizing(true);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task: 'summarize', prompt: post.content }),
      });
      const data = (await res.json()) as { configured?: boolean; content?: string; error?: string };
      if (!data.configured) {
        toast({ title: 'AI not configured', description: data.error, tone: 'info' });
      } else if (data.content) {
        setAiSummary(data.content);
      } else if (data.error) {
        toast({ title: 'AI summary failed', description: data.error, tone: 'error' });
      }
    } finally {
      setSummarizing(false);
    }
  };

  const topLevelComments = comments.filter((c) => !c.parent_id);
  const repliesMap = new Map<string, Comment[]>();
  for (const c of comments) {
    if (c.parent_id) {
      const list = repliesMap.get(c.parent_id) ?? [];
      list.push(c);
      repliesMap.set(c.parent_id, list);
    }
  }

  return (
    <article className="rounded-2xl border border-border bg-card/90 p-5 shadow-adx-card transition hover:border-border/80">
      {/* Author Header */}
      <div className="flex items-start justify-between gap-3">
        <Link href={`/profile/${post.author?.username || ''}`} className="flex items-center gap-3">
          <Avatar
            src={post.author?.avatar_url}
            name={post.author?.full_name}
            username={post.author?.username}
            size="md"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-bold hover:underline">
                {post.author?.full_name || post.author?.username || 'Member'}
              </span>
              {post.author?.is_verified && (
                <CheckCircle2 className="h-3.5 w-3.5 text-brand-cyan" aria-label="Verified" />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
              <span>@{post.author?.username}</span>
              <span>•</span>
              <span>{formatRelativeTime(post.created_at)}</span>
              {post.location && (
                <>
                  <span>•</span>
                  <span className="inline-flex items-center gap-0.5 text-brand-cyan">
                    <MapPin className="h-3 w-3" /> {post.location}
                  </span>
                </>
              )}
            </div>
          </div>
        </Link>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            aria-label="Post options"
          >
            <MoreHorizontal className="h-5 w-5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 z-20 mt-1 w-44 rounded-xl border border-border bg-popover p-1.5 shadow-xl">
              {isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(true);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-secondary"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Edit post
                  </button>
                  <button
                    type="button"
                    onClick={handleDelete}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-red-400 hover:bg-red-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete post
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleHide}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs hover:bg-secondary"
                  >
                    <EyeOff className="h-3.5 w-3.5" /> Hide post
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReportOpen(true);
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs text-amber-400 hover:bg-amber-500/10"
                  >
                    <Flag className="h-3.5 w-3.5" /> Report post
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="mt-3.5 space-y-3">
        {editing ? (
          <div className="space-y-2">
            <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
              <Button size="sm" onClick={handleSaveEdit}>Save</Button>
            </div>
          </div>
        ) : (
          post.content && (
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/95">
              {post.content.split(/(#[a-zA-Z0-9_]+|@[a-zA-Z0-9_]+)/g).map((part, idx) => {
                if (part.startsWith('#')) {
                  return (
                    <Link
                      key={idx}
                      href={`/search?q=${encodeURIComponent(part)}`}
                      className="font-medium text-brand-cyan hover:underline"
                    >
                      {part}
                    </Link>
                  );
                }
                if (part.startsWith('@')) {
                  return (
                    <Link
                      key={idx}
                      href={`/profile/${part.slice(1)}`}
                      className="font-medium text-emerald-400 hover:underline"
                    >
                      {part}
                    </Link>
                  );
                }
                return <React.Fragment key={idx}>{part}</React.Fragment>;
              })}
            </p>
          )
        )}

        {aiSummary && (
          <div className="rounded-xl border border-brand-cyan/30 bg-brand-cyan/10 p-3 text-xs">
            <p className="mb-1 flex items-center gap-1 font-semibold text-brand-cyan">
              <Sparkles className="h-3.5 w-3.5" /> AI Summary
            </p>
            <p className="whitespace-pre-wrap text-foreground/90">{aiSummary}</p>
          </div>
        )}

        {/* Media Gallery */}
        {post.media && post.media.length > 0 && (
          <div
            className={`grid gap-2 overflow-hidden rounded-2xl ${
              post.media.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
            }`}
          >
            {post.media.map((m) => (
              <div key={m.id} className="overflow-hidden rounded-xl border border-border bg-black">
                {m.media_type === 'video' ? (
                  <video src={m.media_url} controls className="max-h-[460px] w-full object-contain" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.media_url}
                    alt="Post media"
                    loading="lazy"
                    className="max-h-[460px] w-full object-cover"
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {/* Link Preview */}
        {post.link_url && (
          <a
            href={post.link_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-3 rounded-xl border border-border bg-secondary/40 p-3 text-xs transition hover:border-brand-cyan/40"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-foreground">{post.link_title || post.link_url}</p>
              {post.link_description && (
                <p className="mt-0.5 line-clamp-2 text-muted-foreground">{post.link_description}</p>
              )}
              <p className="mt-1 truncate text-[11px] text-brand-cyan">{post.link_url}</p>
            </div>
            <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground" />
          </a>
        )}
      </div>

      {/* Action Bar */}
      <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={toggleLike}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              liked ? 'bg-rose-500/15 text-rose-400' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
            }`}
          >
            <Heart className={`h-4 w-4 ${liked ? 'fill-rose-400' : ''}`} />
            <span>{formatCount(likesCount)}</span>
          </button>

          <button
            type="button"
            onClick={loadComments}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <MessageCircle className="h-4 w-4" />
            <span>{formatCount(commentsCount)}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <Share2 className="h-4 w-4" />
            <span>{formatCount(sharesCount)}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          {post.content.length > 140 && (
            <button
              type="button"
              onClick={handleSummarize}
              disabled={summarizing}
              className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-medium text-brand-cyan hover:bg-brand-cyan/10"
            >
              {summarizing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">Summarize</span>
            </button>
          )}
          <button
            type="button"
            onClick={toggleSave}
            aria-label={saved ? 'Unsave post' : 'Save post'}
            className={`rounded-xl p-2 transition ${
              saved ? 'text-brand-cyan' : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
            }`}
          >
            <Bookmark className={`h-4 w-4 ${saved ? 'fill-brand-cyan' : ''}`} />
          </button>
        </div>
      </div>

      {/* Comments & Nested Replies */}
      {commentsOpen && (
        <div className="mt-4 space-y-3 border-t border-border pt-3">
          {replyingTo && (
            <div className="flex items-center justify-between rounded-lg bg-secondary/60 px-3 py-1.5 text-xs">
              <span>
                Replying to <strong>@{replyingTo.author?.username}</strong>
              </span>
              <button type="button" onClick={() => setReplyingTo(null)} className="text-brand-cyan hover:underline">
                Cancel
              </button>
            </div>
          )}

          <form onSubmit={handleAddComment} className="flex gap-2">
            <Input
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              placeholder={replyingTo ? 'Write a reply...' : 'Write a comment...'}
              className="h-9 text-xs"
            />
            <Button type="submit" size="sm" disabled={submittingComment || !commentText.trim()}>
              {submittingComment ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Reply'}
            </Button>
          </form>

          {loadingComments ? (
            <p className="text-xs text-muted-foreground">Loading comments...</p>
          ) : topLevelComments.length === 0 ? (
            <p className="text-xs text-muted-foreground">No comments yet. Start the conversation!</p>
          ) : (
            <div className="space-y-3">
              {topLevelComments.map((comment) => {
                const replies = repliesMap.get(comment.id) ?? [];
                return (
                  <div key={comment.id} className="space-y-2">
                    <div className="flex items-start gap-2.5">
                      <Avatar
                        src={comment.author?.avatar_url}
                        name={comment.author?.full_name}
                        username={comment.author?.username}
                        size="xs"
                      />
                      <div className="flex-1 rounded-xl bg-secondary/50 px-3 py-2 text-xs">
                        <div className="flex items-center justify-between">
                          <Link href={`/profile/${comment.author?.username}`} className="font-semibold hover:underline">
                            {comment.author?.full_name || comment.author?.username}
                          </Link>
                          <span className="text-[11px] text-muted-foreground">
                            {formatRelativeTime(comment.created_at)}
                          </span>
                        </div>
                        <p className="mt-1 text-foreground/90">{comment.content}</p>
                        <button
                          type="button"
                          onClick={() => setReplyingTo(comment)}
                          className="mt-1 text-[11px] font-medium text-brand-cyan hover:underline"
                        >
                          Reply
                        </button>
                      </div>
                    </div>

                    {replies.length > 0 && (
                      <div className="ml-8 space-y-2 border-l border-border pl-3">
                        {replies.map((reply) => (
                          <div key={reply.id} className="flex items-start gap-2">
                            <CornerDownRight className="mt-1 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                            <div className="flex-1 rounded-xl bg-secondary/35 px-3 py-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-semibold">
                                  {reply.author?.full_name || reply.author?.username}
                                </span>
                                <span className="text-[11px] text-muted-foreground">
                                  {formatRelativeTime(reply.created_at)}
                                </span>
                              </div>
                              <p className="mt-1 text-foreground/90">{reply.content}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Report Modal */}
      <Dialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Report Post"
        description="Help keep ADX Connect safe. Reports are reviewed by human moderators."
      >
        <form onSubmit={handleSubmitReport} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-brand-secondary">Reason</label>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="Spam or misleading">Spam or misleading</option>
              <option value="Harassment or hate speech">Harassment or hate speech</option>
              <option value="Violence or dangerous content">Violence or dangerous content</option>
              <option value="Scam or fraud">Scam or fraud</option>
              <option value="Copyright or impersonation">Copyright or impersonation</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-brand-secondary">Additional details (optional)</label>
            <Textarea
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Provide any context for the moderation team..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button type="submit" variant="destructive">Submit Report</Button>
          </div>
        </form>
      </Dialog>
    </article>
  );
}

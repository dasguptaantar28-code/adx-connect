'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Flame, Sparkles, Clock, Users, Plus, Newspaper } from 'lucide-react';
import { PostComposer } from '@/components/feed/post-composer';
import { PostCard } from '@/components/feed/post-card';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { rankPostsForYou } from '@/lib/social/ranking';
import type { Post, Profile, Story } from '@/types/database';

type FeedTab = 'for_you' | 'following' | 'trending' | 'latest';

interface FeedClientProps {
  profile: Profile | null;
  currentUserId: string;
  initialPosts: Post[];
  followedIds: string[];
  stories: Story[];
}

export function FeedClient({
  profile,
  currentUserId,
  initialPosts,
  followedIds,
  stories,
}: FeedClientProps) {
  const [tab, setTab] = useState<FeedTab>('for_you');
  const [posts, setPosts] = useState<Post[]>(initialPosts);

  const followedSet = new Set(followedIds);

  const visiblePosts = (() => {
    if (tab === 'following') {
      return posts.filter((p) => followedSet.has(p.author_id) || p.author_id === currentUserId);
    }
    if (tab === 'trending') {
      return [...posts].sort(
        (a, b) =>
          b.likes_count + b.comments_count * 2 + b.shares_count * 2 -
          (a.likes_count + a.comments_count * 2 + a.shares_count * 2)
      );
    }
    if (tab === 'latest') {
      return [...posts].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return rankPostsForYou(posts, followedSet);
  })();

  // Group stories by author
  const uniqueAuthorStories = Array.from(
    stories.reduce((map, story) => {
      if (!map.has(story.author_id)) map.set(story.author_id, story);
      return map;
    }, new Map<string, Story>()).values()
  );

  const tabs: Array<{ id: FeedTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'for_you', label: 'For You', icon: Sparkles },
    { id: 'following', label: 'Following', icon: Users },
    { id: 'trending', label: 'Trending', icon: Flame },
    { id: 'latest', label: 'Latest', icon: Clock },
  ];

  return (
    <div className="space-y-5">
      {/* Stories Strip */}
      <div className="flex items-center gap-3 overflow-x-auto rounded-2xl border border-border bg-card/90 p-3.5">
        <Link
          href="/stories"
          className="flex shrink-0 flex-col items-center gap-1.5 text-center"
        >
          <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-dashed border-brand-cyan/60 bg-brand-cyan/10 text-brand-cyan transition hover:bg-brand-cyan/20">
            <Plus className="h-6 w-6" />
          </div>
          <span className="w-16 truncate text-[11px] font-medium">Add Story</span>
        </Link>

        {uniqueAuthorStories.map((story) => (
          <Link
            key={story.id}
            href={`/stories?author=${story.author_id}`}
            className="flex shrink-0 flex-col items-center gap-1.5 text-center"
          >
            <div className="rounded-full p-[2px] adx-story-ring">
              <div className="rounded-full bg-card p-[2px]">
                <Avatar
                  src={story.author?.avatar_url}
                  name={story.author?.full_name}
                  username={story.author?.username}
                  size="md"
                />
              </div>
            </div>
            <span className="w-16 truncate text-[11px] font-medium">
              {story.author?.full_name || story.author?.username}
            </span>
          </Link>
        ))}
      </div>

      {/* Post Composer */}
      <PostComposer
        profile={profile}
        onPostCreated={(newPost) => setPosts((prev) => [newPost, ...prev])}
      />

      {/* Feed Tabs */}
      <div className="flex items-center gap-1.5 rounded-2xl border border-border bg-card/80 p-1.5">
        {tabs.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                active
                  ? 'bg-adx-gradient text-white shadow-sm'
                  : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Feed List */}
      {visiblePosts.length === 0 ? (
        <EmptyState
          icon={<Newspaper className="h-6 w-6" />}
          title={tab === 'following' ? 'Follow creators to fill this feed' : 'Your feed is waiting for its first post'}
          description={
            tab === 'following'
              ? 'Explore public posts or search for creators and communities to follow.'
              : 'Publish your first update above or explore public communities.'
          }
          action={
            <Link href="/explore">
              <Button size="sm" variant="secondary">Explore Public Feed</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {visiblePosts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              currentUserId={currentUserId}
              onDelete={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
              onHide={(id) => setPosts((prev) => prev.filter((p) => p.id !== id))}
              onUpdate={(updated) =>
                setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

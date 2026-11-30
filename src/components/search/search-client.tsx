'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Search, Users, Newspaper, Film, ShoppingBag, Calendar, Sparkles, Clock } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { AIAssistantModal } from '@/components/ai/ai-assistant-modal';
import type { Group, MarketplaceListing, Post, Profile, SocialEvent } from '@/types/database';

interface SearchClientProps {
  initialQuery: string;
  users: Profile[];
  posts: Post[];
  reels: Post[];
  groups: Group[];
  listings: MarketplaceListing[];
  events: SocialEvent[];
  trendingTags: Array<{ tag: string; count: number }>;
}

export function SearchClient({
  initialQuery,
  users,
  posts,
  reels,
  groups,
  listings,
  events,
  trendingTags,
}: SearchClientProps) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [tab, setTab] = useState<'all' | 'users' | 'posts' | 'groups' | 'reels' | 'marketplace' | 'events'>('all');
  const [recent, setRecent] = useState<string[]>([]);
  const [aiOpen, setAiOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('adx-recent-searches') || '[]') as string[];
      setRecent(Array.isArray(saved) ? saved.slice(0, 6) : []);
    } catch {
      setRecent([]);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    const nextRecent = [trimmed, ...recent.filter((r) => r !== trimmed)].slice(0, 6);
    setRecent(nextRecent);
    localStorage.setItem('adx-recent-searches', JSON.stringify(nextRecent));
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  };

  const totalCount =
    users.length + posts.length + reels.length + groups.length + listings.length + events.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Search className="h-6 w-6 text-brand-cyan" /> Global Search & Discovery
          </h1>
          <p className="text-sm text-muted-foreground">
            Search users, posts, #hashtags, communities, reels, marketplace, and events.
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setAiOpen(true)}>
          <Sparkles className="h-4 w-4 text-brand-cyan" /> AI Discovery
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search anything on ADX Connect..."
            className="pl-9"
          />
        </div>
        <Button type="submit">Search</Button>
      </form>

      {recent.length > 0 && !initialQuery && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" /> Recent:
          </span>
          {recent.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => router.push(`/search?q=${encodeURIComponent(item)}`)}
              className="rounded-full border border-border px-2.5 py-1 text-xs hover:bg-secondary"
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {trendingTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Trending:</span>
          {trendingTags.map((t) => (
            <Link key={t.tag} href={`/search?q=${encodeURIComponent('#' + t.tag)}`}>
              <Badge variant="default">#{t.tag} ({t.count})</Badge>
            </Link>
          ))}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-border bg-card/85 p-1.5">
        {[
          { id: 'all', label: `All (${totalCount})` },
          { id: 'users', label: `Users (${users.length})` },
          { id: 'posts', label: `Posts (${posts.length})` },
          { id: 'groups', label: `Groups (${groups.length})` },
          { id: 'reels', label: `Reels (${reels.length})` },
          { id: 'marketplace', label: `Marketplace (${listings.length})` },
          { id: 'events', label: `Events (${events.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as typeof tab)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              tab === t.id ? 'bg-adx-gradient text-white' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {totalCount === 0 ? (
        <EmptyState
          icon={<Search className="h-6 w-6" />}
          title={initialQuery ? `No results for "${initialQuery}"` : 'Start searching ADX Connect'}
          description="Try another keyword, #hashtag, or username."
        />
      ) : (
        <div className="space-y-6">
          {(tab === 'all' || tab === 'users') && users.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
                <Users className="h-4 w-4 text-brand-cyan" /> People & Creators
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {users.map((u) => (
                  <Link key={u.id} href={`/profile/${u.username}`}>
                    <Card className="transition hover:border-brand-cyan/40">
                      <CardContent className="flex items-center gap-3 p-3.5">
                        <Avatar src={u.avatar_url} name={u.full_name} username={u.username} />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{u.full_name || u.username}</p>
                          <p className="truncate text-xs text-muted-foreground">@{u.username}</p>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'posts') && posts.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
                <Newspaper className="h-4 w-4 text-brand-cyan" /> Posts
              </h2>
              {posts.map((p) => (
                <Card key={p.id}>
                  <CardContent className="p-4">
                    <Link href={`/profile/${p.author?.username}`} className="text-xs font-semibold text-brand-cyan hover:underline">
                      @{p.author?.username}
                    </Link>
                    <p className="mt-1 text-sm">{p.content}</p>
                  </CardContent>
                </Card>
              ))}
            </section>
          )}

          {(tab === 'all' || tab === 'groups') && groups.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
                <Users className="h-4 w-4 text-emerald-400" /> Communities
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {groups.map((g) => (
                  <Link key={g.id} href={`/groups/${g.id}`}>
                    <Card className="transition hover:border-brand-cyan/40">
                      <CardContent className="p-4">
                        <p className="text-sm font-bold">{g.name}</p>
                        <p className="text-xs text-muted-foreground">{g.members_count} members • {g.category}</p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'reels') && reels.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
                <Film className="h-4 w-4 text-brand-cyan" /> Reels
              </h2>
              {reels.map((r) => (
                <Link key={r.id} href="/reels" className="block">
                  <Card><CardContent className="p-4 text-sm">{r.content || 'Short video reel'}</CardContent></Card>
                </Link>
              ))}
            </section>
          )}

          {(tab === 'all' || tab === 'marketplace') && listings.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
                <ShoppingBag className="h-4 w-4 text-brand-cyan" /> Marketplace
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {listings.map((l) => (
                  <Link key={l.id} href="/marketplace">
                    <Card><CardContent className="p-4"><p className="text-sm font-bold">{l.title}</p><p className="text-xs text-brand-cyan">${l.price}</p></CardContent></Card>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'events') && events.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="flex items-center gap-2 text-sm font-bold text-muted-foreground">
                <Calendar className="h-4 w-4 text-brand-cyan" /> Events
              </h2>
              {events.map((ev) => (
                <Link key={ev.id} href="/events" className="block">
                  <Card><CardContent className="p-4"><p className="text-sm font-bold">{ev.title}</p><p className="text-xs text-muted-foreground">{ev.location || ev.event_type}</p></CardContent></Card>
                </Link>
              ))}
            </section>
          )}
        </div>
      )}

      <AIAssistantModal
        open={aiOpen}
        onClose={() => setAiOpen(false)}
        initialTask="discover"
        initialPrompt={initialQuery}
      />
    </div>
  );
}

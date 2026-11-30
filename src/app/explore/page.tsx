import Link from 'next/link';
import { Compass, Hash, Users, ArrowRight, Globe2 } from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { EmptyState } from '@/components/ui/empty-state';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { formatRelativeTime } from '@/lib/utils';
import type { Group, Post } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function ExplorePage() {
  const configured = isSupabaseConfigured();
  const supabase = configured ? await createServerSupabaseClient() : null;

  let publicPosts: Post[] = [];
  let publicGroups: Group[] = [];

  if (supabase) {
    const [{ data: postsData }, { data: groupsData }] = await Promise.all([
      supabase
        .from('posts')
        .select('*, author:profiles(*), media:post_media(*)')
        .eq('visibility', 'public')
        .eq('is_hidden', false)
        .order('likes_count', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(12),
      supabase
        .from('groups')
        .select('*')
        .eq('privacy', 'public')
        .order('members_count', { ascending: false })
        .limit(6),
    ]);
    publicPosts = (postsData as Post[]) ?? [];
    publicGroups = (groupsData as Group[]) ?? [];
  }

  const hashtagCounts = new Map<string, number>();
  for (const post of publicPosts) {
    for (const tag of post.hashtags || []) {
      hashtagCounts.set(tag, (hashtagCounts.get(tag) ?? 0) + 1);
    }
  }
  const trendingTags = Array.from(hashtagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  return (
    <div className="min-h-screen bg-brand-black text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-brand-black/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
          <AdxLogo href="/" size="sm" />
          <div className="flex items-center gap-2">
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Join ADX Connect</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="flex items-center gap-2 text-2xl font-bold">
                <Compass className="h-6 w-6 text-brand-cyan" /> Explore Public Content
              </h1>
              <p className="mt-1 text-sm text-brand-secondary">
                Discover public posts, creators, and communities across ADX Connect.
              </p>
            </div>
          </div>

          {!configured ? (
            <EmptyState
              icon={<Globe2 className="h-6 w-6" />}
              title="Supabase database not yet connected"
              description="Connect your Supabase URL and Anon Key in .env.local and run the migrations to load live public posts and communities."
              action={
                <Link href="/login">
                  <Button size="sm">Check Setup</Button>
                </Link>
              }
            />
          ) : publicPosts.length === 0 ? (
            <EmptyState
              icon={<Compass className="h-6 w-6" />}
              title="No public posts yet"
              description="Be the first creator to publish a public post on ADX Connect."
              action={
                <Link href="/signup">
                  <Button size="sm">Create Account & Post</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-4">
              {publicPosts.map((post) => (
                <Card key={post.id} className="border-white/10 bg-brand-bg/90">
                  <CardContent className="p-5">
                    <div className="mb-3 flex items-center gap-3">
                      <Avatar
                        src={post.author?.avatar_url}
                        name={post.author?.full_name}
                        username={post.author?.username}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {post.author?.full_name || post.author?.username}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          @{post.author?.username} • {formatRelativeTime(post.created_at)}
                        </p>
                      </div>
                      <Badge variant="outline">{post.post_type}</Badge>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/95">
                      {post.content}
                    </p>
                    {post.media && post.media.length > 0 && (
                      <div className="mt-3 overflow-hidden rounded-xl border border-border">
                        {post.media[0].media_type === 'video' ? (
                          <video src={post.media[0].media_url} controls className="max-h-96 w-full bg-black" />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={post.media[0].media_url} alt="Post attachment" className="max-h-96 w-full object-cover" />
                        )}
                      </div>
                    )}
                    <div className="mt-3 flex items-center gap-4 text-xs text-muted-foreground">
                      <span>{post.likes_count} likes</span>
                      <span>{post.comments_count} comments</span>
                      <span>{post.shares_count} shares</span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <Card className="border-white/10 bg-brand-bg/90">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Hash className="h-4 w-4 text-brand-cyan" /> Trending Hashtags
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {trendingTags.length === 0 ? (
                <p className="text-xs text-muted-foreground">Hashtags appear here as public posts are created.</p>
              ) : (
                trendingTags.map(([tag, count]) => (
                  <Badge key={tag} variant="default">
                    #{tag} ({count})
                  </Badge>
                ))
              )}
            </CardContent>
          </Card>

          <Card className="border-white/10 bg-brand-bg/90">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-emerald-400" /> Public Communities
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {publicGroups.length === 0 ? (
                <p className="text-xs text-muted-foreground">No public communities created yet.</p>
              ) : (
                publicGroups.map((group) => (
                  <div key={group.id} className="flex items-center justify-between gap-2 rounded-xl border border-border p-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{group.name}</p>
                      <p className="text-xs text-muted-foreground">{group.members_count} members</p>
                    </div>
                    <Link href={`/groups/${group.id}`}>
                      <Button variant="ghost" size="sm">
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </aside>
      </main>
    </div>
  );
}

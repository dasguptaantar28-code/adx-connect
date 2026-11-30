'use client';

import { useState } from 'react';
import { Eye, EyeOff, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { formatRelativeTime } from '@/lib/utils';
import type { Post } from '@/types/database';

export function AdminPostsClient({ initialPosts }: { initialPosts: Post[] }) {
  const { toast } = useToast();
  const [posts, setPosts] = useState(initialPosts);

  const toggleHidden = async (post: Post) => {
    const supabase = createClient();
    if (!supabase) return;
    const next = !post.is_hidden;
    const { error } = await supabase.from('posts').update({ is_hidden: next }).eq('id', post.id);
    if (error) {
      toast({ title: 'Action failed', description: error.message, tone: 'error' });
      return;
    }
    setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, is_hidden: next } : p)));
    toast({ title: next ? 'Post hidden' : 'Post restored', tone: 'info' });
  };

  const deletePost = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (error) {
      toast({ title: 'Delete failed', description: error.message, tone: 'error' });
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== id));
    toast({ title: 'Post permanently removed', tone: 'info' });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Post Moderation</h1>
        <p className="text-sm text-brand-secondary">Hide, restore, or remove policy-violating posts.</p>
      </div>
      <div className="space-y-3">
        {posts.map((post) => (
          <Card key={post.id} className="border-white/10 bg-brand-bg/90">
            <CardContent className="space-y-2 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold">@{post.author?.username || 'user'}</span>
                  <span className="text-brand-secondary">• {formatRelativeTime(post.created_at)}</span>
                  <Badge variant={post.is_hidden ? 'destructive' : 'green'}>
                    {post.is_hidden ? 'Hidden' : 'Visible'}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => toggleHidden(post)}>
                    {post.is_hidden ? <><Eye className="h-3.5 w-3.5" /> Restore</> : <><EyeOff className="h-3.5 w-3.5" /> Hide</>}
                  </Button>
                  <Button size="sm" variant="destructive" onClick={() => deletePost(post.id)}>
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </Button>
                </div>
              </div>
              <p className="text-sm text-white/90">{post.content || '(Media post)'}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

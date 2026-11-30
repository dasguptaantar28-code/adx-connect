'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Users, Plus, Lock, Globe, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { validateUploadFile } from '@/lib/security/validation';
import { slugify } from '@/lib/utils';
import type { Group } from '@/types/database';

export function GroupsClient({
  currentUserId,
  initialGroups,
}: {
  currentUserId: string;
  initialGroups: Group[];
}) {
  const { toast } = useToast();
  const [groups, setGroups] = useState<Group[]>(initialGroups);
  const [filter, setFilter] = useState<'all' | 'joined'>('all');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Technology');
  const [privacy, setPrivacy] = useState<'public' | 'private'>('public');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 3) {
      toast({ title: 'Group name must be at least 3 characters', tone: 'error' });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;

    setCreating(true);
    let coverUrl: string | null = null;
    if (coverFile) {
      const check = validateUploadFile(coverFile, 'group');
      if (!check.valid) {
        setCreating(false);
        toast({ title: 'Invalid cover image', description: check.error, tone: 'error' });
        return;
      }
      const ext = coverFile.name.split('.').pop() || 'jpg';
      const path = `${currentUserId}/group-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('groups').upload(path, coverFile);
      if (!upErr) {
        coverUrl = supabase.storage.from('groups').getPublicUrl(path).data.publicUrl;
      }
    }

    const slug = `${slugify(name)}-${Date.now().toString(36)}`;
    const { data, error } = await supabase
      .from('groups')
      .insert({
        name: name.trim(),
        slug,
        description: description.trim(),
        category,
        privacy,
        cover_url: coverUrl,
        created_by: currentUserId,
      })
      .select('*')
      .single();

    setCreating(false);
    if (error || !data) {
      toast({ title: 'Could not create group', description: error?.message, tone: 'error' });
      return;
    }

    const created: Group = {
      ...(data as Group),
      my_membership: { role: 'owner', status: 'active' },
    };
    setGroups((prev) => [created, ...prev]);
    setCreateOpen(false);
    setName('');
    setDescription('');
    setCoverFile(null);
    toast({ title: 'Community created!', tone: 'success' });
  };

  const visible =
    filter === 'joined' ? groups.filter((g) => g.my_membership?.status === 'active') : groups;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <Users className="h-6 w-6 text-brand-cyan" /> Groups & Communities
          </h1>
          <p className="text-sm text-muted-foreground">Join communities or launch your own space.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Create Community
        </Button>
      </div>

      <div className="flex gap-2">
        <Button size="sm" variant={filter === 'all' ? 'default' : 'outline'} onClick={() => setFilter('all')}>
          All Communities ({groups.length})
        </Button>
        <Button size="sm" variant={filter === 'joined' ? 'default' : 'outline'} onClick={() => setFilter('joined')}>
          My Groups ({groups.filter((g) => g.my_membership?.status === 'active').length})
        </Button>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No communities found"
          description="Create the first community in your interest area!"
          action={<Button onClick={() => setCreateOpen(true)}>Create Community</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {visible.map((group) => (
            <Card key={group.id} className="overflow-hidden transition hover:border-brand-cyan/40">
              <div className="h-28 w-full bg-gradient-to-r from-brand-green/35 via-brand-blue/35 to-brand-cyan/30">
                {group.cover_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={group.cover_url} alt={group.name} className="h-full w-full object-cover" />
                )}
              </div>
              <CardContent className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold">{group.name}</h2>
                    <p className="text-xs text-muted-foreground">
                      {group.members_count} members • {group.category}
                    </p>
                  </div>
                  <Badge variant="outline">
                    {group.privacy === 'private' ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                    {group.privacy}
                  </Badge>
                </div>
                <p className="line-clamp-2 text-xs text-muted-foreground">{group.description}</p>
                <div className="flex items-center justify-between pt-1">
                  {group.my_membership ? (
                    <Badge variant="green">{group.my_membership.status === 'pending' ? 'Pending' : group.my_membership.role}</Badge>
                  ) : (
                    <span />
                  )}
                  <Link href={`/groups/${group.id}`}>
                    <Button size="sm" variant="secondary">Open Group</Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Create Community">
        <form onSubmit={handleCreateGroup} className="space-y-4">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Community name" required />
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe what members share and discuss..." required />
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="Technology">Technology</option>
              <option value="AI & Creators">AI & Creators</option>
              <option value="Business">Business</option>
              <option value="Design">Design</option>
              <option value="Gaming">Gaming</option>
              <option value="General">General</option>
            </select>
            <select
              value={privacy}
              onChange={(e) => setPrivacy(e.target.value as 'public' | 'private')}
              className="rounded-xl border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="public">Public (anyone can join)</option>
              <option value="private">Private (approval required)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">Cover image (optional)</label>
            <Input type="file" accept="image/*" onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={creating}>
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Create
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

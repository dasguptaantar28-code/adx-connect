'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import type { Group } from '@/types/database';

export function AdminGroupsClient({ initialGroups }: { initialGroups: Group[] }) {
  const { toast } = useToast();
  const [groups, setGroups] = useState(initialGroups);

  const deleteGroup = async (id: string) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase.from('groups').delete().eq('id', id);
    if (error) {
      toast({ title: 'Delete failed', description: error.message, tone: 'error' });
      return;
    }
    setGroups((prev) => prev.filter((g) => g.id !== id));
    toast({ title: 'Group removed', tone: 'info' });
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Group Management</h1>
        <p className="text-sm text-brand-secondary">Oversee public and private communities.</p>
      </div>
      <div className="space-y-3">
        {groups.map((g) => (
          <Card key={g.id} className="border-white/10 bg-brand-bg/90">
            <CardContent className="flex items-center justify-between gap-3 p-4">
              <div>
                <div className="flex items-center gap-2">
                  <Link href={`/groups/${g.id}`} className="text-sm font-bold hover:underline">
                    {g.name}
                  </Link>
                  <Badge variant="outline">{g.privacy}</Badge>
                </div>
                <p className="text-xs text-brand-secondary">
                  {g.members_count} members • {g.category}
                </p>
              </div>
              <Button size="sm" variant="destructive" onClick={() => deleteGroup(g.id)}>
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

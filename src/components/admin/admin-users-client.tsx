'use client';

import { useState } from 'react';
import { CheckCircle2, Ban, ShieldAlert, RotateCcw } from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import type { AccountStatus, Profile } from '@/types/database';

export function AdminUsersClient({ initialUsers }: { initialUsers: Profile[] }) {
  const { toast } = useToast();
  const [users, setUsers] = useState(initialUsers);
  const [query, setQuery] = useState('');
  const [targetUser, setTargetUser] = useState<Profile | null>(null);
  const [nextStatus, setNextStatus] = useState<AccountStatus>('suspended');
  const [reason, setReason] = useState('');

  const filtered = users.filter(
    (u) =>
      !query.trim() ||
      u.username.toLowerCase().includes(query.toLowerCase()) ||
      u.full_name.toLowerCase().includes(query.toLowerCase())
  );

  const toggleVerified = async (user: Profile) => {
    const supabase = createClient();
    if (!supabase) return;
    const next = !user.is_verified;
    const { error } = await supabase.from('profiles').update({ is_verified: next }).eq('id', user.id);
    if (error) {
      toast({ title: 'Update failed', description: error.message, tone: 'error' });
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === user.id ? { ...u, is_verified: next } : u)));
    toast({ title: next ? 'User verified' : 'Verification removed', tone: 'success' });
  };

  const applyStatus = async (user: Profile, status: AccountStatus, statusReason: string | null) => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase
      .from('profiles')
      .update({ account_status: status, status_reason: statusReason })
      .eq('id', user.id);
    if (error) {
      toast({ title: 'Status update failed', description: error.message, tone: 'error' });
      return;
    }
    setUsers((prev) =>
      prev.map((u) => (u.id === user.id ? { ...u, account_status: status, status_reason: statusReason } : u))
    );
    setTargetUser(null);
    setReason('');
    toast({ title: `Account marked ${status}`, tone: 'success' });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">User Management</h1>
          <p className="text-sm text-brand-secondary">Verify creators, suspend, ban with reason, or restore accounts.</p>
        </div>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by name or @username..."
          className="max-w-xs"
        />
      </div>

      <div className="space-y-3">
        {filtered.map((user) => (
          <Card key={user.id} className="border-white/10 bg-brand-bg/90">
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                <Avatar src={user.avatar_url} name={user.full_name} username={user.username} size="sm" />
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold">{user.full_name || user.username}</span>
                    {user.is_verified && <CheckCircle2 className="h-3.5 w-3.5 text-brand-cyan" />}
                    <Badge variant={user.account_status === 'active' ? 'green' : 'destructive'}>
                      {user.account_status}
                    </Badge>
                  </div>
                  <p className="text-xs text-brand-secondary">
                    @{user.username} • {user.posts_count} posts • {user.followers_count} followers
                  </p>
                  {user.status_reason && (
                    <p className="mt-0.5 text-xs text-red-300">Reason: {user.status_reason}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => toggleVerified(user)}>
                  {user.is_verified ? 'Unverify' : 'Verify'}
                </Button>
                {user.account_status !== 'active' ? (
                  <Button size="sm" variant="secondary" onClick={() => applyStatus(user, 'active', null)}>
                    <RotateCcw className="h-3.5 w-3.5" /> Restore
                  </Button>
                ) : (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setTargetUser(user);
                        setNextStatus('suspended');
                      }}
                    >
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-400" /> Suspend
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        setTargetUser(user);
                        setNextStatus('banned');
                      }}
                    >
                      <Ban className="h-3.5 w-3.5" /> Ban
                    </Button>
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog
        open={Boolean(targetUser)}
        onClose={() => setTargetUser(null)}
        title={`${nextStatus === 'banned' ? 'Ban' : 'Suspend'} @${targetUser?.username}`}
        description="Provide an audit reason for this enforcement action."
      >
        <div className="space-y-4">
          <Input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Policy violation reason..."
          />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setTargetUser(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => targetUser && applyStatus(targetUser, nextStatus, reason.trim() || 'Policy violation')}
            >
              Confirm {nextStatus}
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}

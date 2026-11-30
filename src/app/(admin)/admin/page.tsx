import Link from 'next/link';
import { Users, FileText, MessageSquare, Layers, Flag, Activity } from 'lucide-react';
import { AdminNav } from '@/components/admin/admin-nav';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { requireAdminSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { formatRelativeTime } from '@/lib/utils';
import type { Profile } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminOverviewPage() {
  const session = await requireAdminSession();
  const supabase = await createServerSupabaseClient();

  let stats = {
    users: 0,
    activeUsers: 0,
    posts: 0,
    comments: 0,
    groups: 0,
    pendingReports: 0,
  };
  let recentUsers: Profile[] = [];

  if (supabase) {
    const [u, active, p, c, g, r, rec] = await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('account_status', 'active'),
      supabase.from('posts').select('id', { count: 'exact', head: true }),
      supabase.from('comments').select('id', { count: 'exact', head: true }),
      supabase.from('groups').select('id', { count: 'exact', head: true }),
      supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
      supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(8),
    ]);

    stats = {
      users: u.count ?? 0,
      activeUsers: active.count ?? 0,
      posts: p.count ?? 0,
      comments: c.count ?? 0,
      groups: g.count ?? 0,
      pendingReports: r.count ?? 0,
    };
    recentUsers = (rec.data as Profile[]) ?? [];
  }

  const cards = [
    { label: 'Total Users', value: stats.users, icon: Users },
    { label: 'Active Users', value: stats.activeUsers, icon: Activity },
    { label: 'Total Posts', value: stats.posts, icon: FileText },
    { label: 'Total Comments', value: stats.comments, icon: MessageSquare },
    { label: 'Communities', value: stats.groups, icon: Layers },
    { label: 'Pending Reports', value: stats.pendingReports, icon: Flag },
  ];

  return (
    <AdminNav role={session.role}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Admin Dashboard</h1>
          <p className="text-sm text-brand-secondary">
            Role-protected governance, moderation, and platform observability.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.label} className="border-white/10 bg-brand-bg/90">
                <CardContent className="flex items-center justify-between p-5">
                  <div>
                    <p className="text-xs text-brand-secondary">{item.label}</p>
                    <p className="mt-1 text-2xl font-extrabold">{item.value}</p>
                  </div>
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-cyan/15 text-brand-cyan">
                    <Icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <Card className="border-white/10 bg-brand-bg/90">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Recent Registrations</CardTitle>
            <Link href="/admin/users" className="text-xs text-brand-cyan hover:underline">
              Manage all users
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentUsers.length === 0 ? (
              <p className="text-xs text-brand-secondary">No users registered yet.</p>
            ) : (
              recentUsers.map((u) => (
                <div key={u.id} className="flex items-center justify-between rounded-xl border border-white/10 p-3">
                  <div className="flex items-center gap-3">
                    <Avatar src={u.avatar_url} name={u.full_name} username={u.username} size="sm" />
                    <div>
                      <p className="text-sm font-semibold">{u.full_name || u.username}</p>
                      <p className="text-xs text-brand-secondary">@{u.username}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={u.account_status === 'active' ? 'green' : 'destructive'}>
                      {u.account_status}
                    </Badge>
                    <span className="text-xs text-brand-secondary">{formatRelativeTime(u.created_at)}</span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </AdminNav>
  );
}

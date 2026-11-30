import { AdminNav } from '@/components/admin/admin-nav';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireAdminSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminAnalyticsPage() {
  const session = await requireAdminSession();
  const supabase = await createServerSupabaseClient();

  let metrics = {
    standardPosts: 0,
    reels: 0,
    stories: 0,
    messages: 0,
    marketplaceListings: 0,
    events: 0,
    resolvedReports: 0,
  };

  if (supabase) {
    const [sp, rl, st, msg, mk, ev, rr] = await Promise.all([
      supabase.from('posts').select('id', { count: 'exact', head: true }).eq('post_type', 'standard'),
      supabase.from('posts').select('id', { count: 'exact', head: true }).eq('post_type', 'reel'),
      supabase.from('stories').select('id', { count: 'exact', head: true }),
      supabase.from('messages').select('id', { count: 'exact', head: true }),
      supabase.from('marketplace_listings').select('id', { count: 'exact', head: true }),
      supabase.from('events').select('id', { count: 'exact', head: true }),
      supabase.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'resolved'),
    ]);
    metrics = {
      standardPosts: sp.count ?? 0,
      reels: rl.count ?? 0,
      stories: st.count ?? 0,
      messages: msg.count ?? 0,
      marketplaceListings: mk.count ?? 0,
      events: ev.count ?? 0,
      resolvedReports: rr.count ?? 0,
    };
  }

  return (
    <AdminNav role={session.role}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Platform Analytics</h1>
          <p className="text-sm text-brand-secondary">Live PostgreSQL counts across all ADX Connect modules.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { label: 'Standard Posts', value: metrics.standardPosts },
            { label: 'Short Videos / Reels', value: metrics.reels },
            { label: 'Active & Historical Stories', value: metrics.stories },
            { label: 'Messages Exchanged', value: metrics.messages },
            { label: 'Marketplace Listings', value: metrics.marketplaceListings },
            { label: 'Events Hosted', value: metrics.events },
            { label: 'Resolved Safety Reports', value: metrics.resolvedReports },
          ].map((m) => (
            <Card key={m.label} className="border-white/10 bg-brand-bg/90">
              <CardHeader className="pb-2">
                <CardTitle className="text-xs font-medium text-brand-secondary">{m.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-extrabold text-brand-cyan">{m.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </AdminNav>
  );
}

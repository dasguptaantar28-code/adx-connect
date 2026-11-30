import { AdminNav } from '@/components/admin/admin-nav';
import { AdminReportsClient } from '@/components/admin/admin-reports-client';
import { requireAdminSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Report } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminReportsPage() {
  const session = await requireAdminSession();
  const supabase = await createServerSupabaseClient();
  const { data } = supabase
    ? await supabase
        .from('reports')
        .select('*, reporter:profiles!reports_reporter_id_fkey(*)')
        .order('created_at', { ascending: false })
        .limit(60)
    : { data: [] };

  return (
    <AdminNav role={session.role}>
      <AdminReportsClient reviewerId={session.userId} initialReports={(data as Report[]) ?? []} />
    </AdminNav>
  );
}

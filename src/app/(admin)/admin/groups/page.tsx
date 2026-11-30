import { AdminNav } from '@/components/admin/admin-nav';
import { AdminGroupsClient } from '@/components/admin/admin-groups-client';
import { requireAdminSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Group } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminGroupsPage() {
  const session = await requireAdminSession();
  const supabase = await createServerSupabaseClient();
  const { data } = supabase
    ? await supabase.from('groups').select('*').order('created_at', { ascending: false }).limit(60)
    : { data: [] };

  return (
    <AdminNav role={session.role}>
      <AdminGroupsClient initialGroups={(data as Group[]) ?? []} />
    </AdminNav>
  );
}

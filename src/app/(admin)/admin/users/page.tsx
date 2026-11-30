import { AdminNav } from '@/components/admin/admin-nav';
import { AdminUsersClient } from '@/components/admin/admin-users-client';
import { requireAdminSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Profile } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminUsersPage() {
  const session = await requireAdminSession();
  const supabase = await createServerSupabaseClient();
  const { data } = supabase
    ? await supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(100)
    : { data: [] };

  return (
    <AdminNav role={session.role}>
      <AdminUsersClient initialUsers={(data as Profile[]) ?? []} />
    </AdminNav>
  );
}

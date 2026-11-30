import { AdminNav } from '@/components/admin/admin-nav';
import { AdminSettingsClient } from '@/components/admin/admin-settings-client';
import { requireAdminSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { AdminAnnouncement } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminSettingsPage() {
  const session = await requireAdminSession();
  const supabase = await createServerSupabaseClient();

  const [{ data: announcements }, { data: config }] = supabase
    ? await Promise.all([
        supabase.from('admin_announcements').select('*').order('created_at', { ascending: false }).limit(20),
        supabase.from('platform_settings').select('value').eq('key', 'general').maybeSingle(),
      ])
    : [{ data: [] }, { data: null }];

  const val = (config as { value?: { registration_open?: boolean; maintenance_mode?: boolean } } | null)?.value;

  return (
    <AdminNav role={session.role}>
      <AdminSettingsClient
        adminId={session.userId}
        initialAnnouncements={(announcements as AdminAnnouncement[]) ?? []}
        initialRegistrationOpen={val?.registration_open ?? true}
        initialMaintenanceMode={val?.maintenance_mode ?? false}
      />
    </AdminNav>
  );
}

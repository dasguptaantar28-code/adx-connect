import { AdminNav } from '@/components/admin/admin-nav';
import { AdminPostsClient } from '@/components/admin/admin-posts-client';
import { requireAdminSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Post } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function AdminPostsPage() {
  const session = await requireAdminSession();
  const supabase = await createServerSupabaseClient();
  const { data } = supabase
    ? await supabase
        .from('posts')
        .select('*, author:profiles(*)')
        .order('created_at', { ascending: false })
        .limit(60)
    : { data: [] };

  return (
    <AdminNav role={session.role}>
      <AdminPostsClient initialPosts={(data as Post[]) ?? []} />
    </AdminNav>
  );
}

import { redirect } from 'next/navigation';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import type { Profile, UserRole, UserSettings } from '@/types/database';

export interface SessionContext {
  userId: string;
  email: string | undefined;
  profile: Profile | null;
  role: UserRole;
  settings: UserSettings | null;
}

export async function getSessionContext(): Promise<SessionContext | null> {
  const supabase = await createServerSupabaseClient();
  if (!supabase) return null;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: roleRow }, { data: settings }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('user_roles').select('role').eq('user_id', user.id).maybeSingle(),
    supabase.from('user_settings').select('*').eq('user_id', user.id).maybeSingle(),
  ]);

  return {
    userId: user.id,
    email: user.email,
    profile: (profile as Profile | null) ?? null,
    role: ((roleRow as { role?: UserRole } | null)?.role ?? 'user') as UserRole,
    settings: (settings as UserSettings | null) ?? null,
  };
}

export async function requireAuthenticatedSession(): Promise<SessionContext> {
  const ctx = await getSessionContext();
  if (!ctx) {
    redirect('/login');
  }
  return ctx;
}

export async function requireAdminSession(): Promise<SessionContext> {
  const ctx = await requireAuthenticatedSession();
  if (!['moderator', 'admin', 'super_admin'].includes(ctx.role)) {
    redirect('/home?error=unauthorized');
  }
  return ctx;
}

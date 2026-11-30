import { AppShell } from '@/components/layout/app-shell';
import { MessengerClient } from '@/components/messaging/messenger-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { Conversation, Profile } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string }>;
}) {
  const { c: activeConvId } = await searchParams;
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let conversations: Conversation[] = [];
  let contacts: Profile[] = [];

  if (supabase) {
    const [{ data: myMemberships }, { data: allProfiles }] = await Promise.all([
      supabase
        .from('conversation_members')
        .select('conversation_id')
        .eq('user_id', session.userId),
      supabase
        .from('profiles')
        .select('*')
        .neq('id', session.userId)
        .eq('account_status', 'active')
        .limit(40),
    ]);

    const convIds = ((myMemberships as Array<{ conversation_id: string }>) ?? []).map(
      (m) => m.conversation_id
    );

    if (convIds.length > 0) {
      const { data: convData } = await supabase
        .from('conversations')
        .select('*, members:conversation_members(user_id, role, last_read_at, profile:profiles(*))')
        .in('id', convIds)
        .order('last_message_at', { ascending: false });
      conversations = (convData as Conversation[]) ?? [];
    }

    contacts = (allProfiles as Profile[]) ?? [];
  }

  return (
    <AppShell
      profile={session.profile}
      role={session.role}
      unreadNotifications={sidebar.unreadNotifications}
      trendingHashtags={sidebar.trendingHashtags}
      suggestedProfiles={sidebar.suggestedProfiles}
      suggestedGroups={sidebar.suggestedGroups}
      announcements={sidebar.announcements}
    >
      <MessengerClient
        currentUserId={session.userId}
        currentProfile={session.profile}
        initialConversations={conversations}
        initialActiveId={activeConvId ?? null}
        availableContacts={contacts}
      />
    </AppShell>
  );
}

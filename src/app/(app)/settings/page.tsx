import { AppShell } from '@/components/layout/app-shell';
import { SettingsClient } from '@/components/settings/settings-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { getShellSidebarData } from '@/lib/social/shell-data';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const session = await requireAuthenticatedSession();
  const sidebar = await getShellSidebarData(session.userId);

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
      <SettingsClient
        userId={session.userId}
        email={session.email || ''}
        initialSettings={session.settings}
      />
    </AppShell>
  );
}

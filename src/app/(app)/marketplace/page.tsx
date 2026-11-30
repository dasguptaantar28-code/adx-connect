import { AppShell } from '@/components/layout/app-shell';
import { MarketplaceClient } from '@/components/marketplace/marketplace-client';
import { requireAuthenticatedSession } from '@/lib/auth/session';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { getShellSidebarData } from '@/lib/social/shell-data';
import type { MarketplaceListing } from '@/types/database';

export const dynamic = 'force-dynamic';

export default async function MarketplacePage() {
  const session = await requireAuthenticatedSession();
  const supabase = await createServerSupabaseClient();
  const sidebar = await getShellSidebarData(session.userId);

  let listings: MarketplaceListing[] = [];
  if (supabase) {
    const { data } = await supabase
      .from('marketplace_listings')
      .select('*, seller:profiles(*)')
      .neq('status', 'removed')
      .order('created_at', { ascending: false })
      .limit(40);
    listings = (data as MarketplaceListing[]) ?? [];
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
      <MarketplaceClient
        currentUserId={session.userId}
        currentProfile={session.profile}
        initialListings={listings}
      />
    </AppShell>
  );
}

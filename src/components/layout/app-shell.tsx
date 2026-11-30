'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Home,
  Compass,
  Film,
  CircleDot,
  Users,
  MessageCircle,
  Bell,
  UserPlus,
  Bookmark,
  ShoppingBag,
  Calendar,
  User,
  Settings,
  ShieldAlert,
  Search,
  Sparkles,
  Sun,
  Moon,
  LogOut,
  PlusSquare,
  Hash,
  Megaphone,
} from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { AIAssistantModal } from '@/components/ai/ai-assistant-modal';
import { InstallAppButton } from '@/components/pwa/pwa-provider';
import { useTheme } from '@/components/providers/theme-provider';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import type { AdminAnnouncement, Group, Profile, UserRole } from '@/types/database';

interface AppShellProps {
  profile: Profile | null;
  role: UserRole;
  unreadNotifications?: number;
  trendingHashtags?: Array<{ tag: string; count: number }>;
  suggestedProfiles?: Profile[];
  suggestedGroups?: Group[];
  announcements?: AdminAnnouncement[];
  children: React.ReactNode;
}

export function AppShell({
  profile,
  role,
  unreadNotifications = 0,
  trendingHashtags = [],
  suggestedProfiles = [],
  suggestedGroups = [],
  announcements = [],
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(unreadNotifications);

  useEffect(() => {
    setUnreadCount(unreadNotifications);
  }, [unreadNotifications]);

  // Realtime notification counter subscription
  useEffect(() => {
    const supabase = createClient();
    if (!supabase || !profile?.id) return;

    const channel = supabase
      .channel(`notifications:${profile.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${profile.id}`,
        },
        () => {
          setUnreadCount((c) => c + 1);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [profile?.id]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.push('/login');
    router.refresh();
  };

  const isAdmin = ['moderator', 'admin', 'super_admin'].includes(role);
  const profileHref = profile?.username ? `/profile/${profile.username}` : '/onboarding';

  const navItems = [
    { href: '/home', label: 'Home', icon: Home },
    { href: '/explore', label: 'Explore', icon: Compass },
    { href: '/reels', label: 'Reels', icon: Film },
    { href: '/stories', label: 'Stories', icon: CircleDot },
    { href: '/groups', label: 'Communities', icon: Users },
    { href: '/messages', label: 'Messages', icon: MessageCircle },
    { href: '/notifications', label: 'Notifications', icon: Bell, badge: unreadCount },
    { href: '/friends', label: 'Friends', icon: UserPlus },
    { href: '/saved', label: 'Saved', icon: Bookmark },
    { href: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
    { href: '/events', label: 'Events', icon: Calendar },
    { href: profileHref, label: 'Profile', icon: User },
    { href: '/settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4">
          <div className="flex items-center gap-3">
            <AdxLogo href="/home" size="sm" showText />
          </div>

          <form onSubmit={handleSearch} className="hidden max-w-md flex-1 sm:block">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ADX Connect (#tags, people, groups, events)..."
                className="h-9 rounded-full bg-secondary/60 pl-9 text-xs"
              />
            </div>
          </form>

          <div className="flex items-center gap-2">
            <InstallAppButton className="hidden rounded-full md:inline-flex" />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setAiOpen(true)}
              className="gap-1.5 rounded-full border-brand-cyan/30"
            >
              <Sparkles className="h-3.5 w-3.5 text-brand-cyan" />
              <span className="hidden sm:inline">ADX AI</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-full"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>

            <Link
              href="/notifications"
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-secondary"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-cyan px-1 text-[10px] font-bold text-brand-black">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Link>

            <Link href={profileHref} className="hidden items-center gap-2 rounded-full pl-1 pr-2 hover:bg-secondary sm:inline-flex">
              <Avatar src={profile?.avatar_url} name={profile?.full_name} username={profile?.username} size="xs" online />
              <span className="max-w-[100px] truncate text-xs font-semibold">
                {profile?.full_name || profile?.username || 'Account'}
              </span>
            </Link>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={handleSignOut}
              aria-label="Sign out"
              className="h-9 w-9 rounded-full text-muted-foreground hover:text-red-400"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main 3-Column Desktop Layout */}
      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-3 pb-24 pt-5 sm:px-5 lg:grid-cols-12 lg:pb-10">
        {/* Left Navigation Sidebar */}
        <aside className="hidden lg:col-span-3 lg:block xl:col-span-2">
          <div className="sticky top-20 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || (item.href !== '/home' && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition',
                    active
                      ? 'bg-adx-gradient text-white shadow-sm'
                      : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <Badge variant="default" className="px-1.5 py-0 text-[10px]">
                      {item.badge}
                    </Badge>
                  )}
                </Link>
              );
            })}

            {isAdmin && (
              <Link
                href="/admin"
                className={cn(
                  'mt-2 flex items-center gap-3 rounded-xl border border-amber-500/30 px-3 py-2.5 text-sm font-semibold transition',
                  pathname.startsWith('/admin')
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-amber-300/90 hover:bg-amber-500/10'
                )}
              >
                <ShieldAlert className="h-4 w-4" />
                <span>Admin Panel</span>
              </Link>
            )}

            <div className="pt-3">
              <Link href="/home?compose=1">
                <Button className="w-full rounded-xl">
                  <PlusSquare className="h-4 w-4" />
                  Create Post
                </Button>
              </Link>
            </div>
          </div>
        </aside>

        {/* Center Content */}
        <main className="min-w-0 lg:col-span-9 xl:col-span-7">{children}</main>

        {/* Right Discovery Sidebar */}
        <aside className="hidden space-y-5 xl:col-span-3 xl:block">
          {announcements.length > 0 && (
            <div className="rounded-2xl border border-brand-cyan/30 bg-brand-cyan/10 p-4">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-cyan">
                <Megaphone className="h-3.5 w-3.5" /> Announcement
              </p>
              <p className="mt-1.5 text-sm font-semibold">{announcements[0].title}</p>
              <p className="mt-1 text-xs text-muted-foreground">{announcements[0].content}</p>
            </div>
          )}

          <div className="rounded-2xl border border-border bg-card/85 p-4">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
              <Hash className="h-4 w-4 text-brand-cyan" /> Trending Now
            </h2>
            {trendingHashtags.length === 0 ? (
              <p className="text-xs text-muted-foreground">No hashtags trending yet. Start posting with #tags!</p>
            ) : (
              <div className="space-y-2">
                {trendingHashtags.map((item) => (
                  <Link
                    key={item.tag}
                    href={`/search?q=${encodeURIComponent('#' + item.tag)}`}
                    className="flex items-center justify-between rounded-xl px-2.5 py-1.5 text-sm hover:bg-secondary/60"
                  >
                    <span className="font-medium text-brand-cyan">#{item.tag}</span>
                    <span className="text-xs text-muted-foreground">{item.count} posts</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card/85 p-4">
            <h2 className="mb-3 text-sm font-bold">Suggested Creators</h2>
            {suggestedProfiles.length === 0 ? (
              <p className="text-xs text-muted-foreground">No new suggestions right now.</p>
            ) : (
              <div className="space-y-3">
                {suggestedProfiles.map((p) => (
                  <Link
                    key={p.id}
                    href={`/profile/${p.username}`}
                    className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-secondary/60"
                  >
                    <Avatar src={p.avatar_url} name={p.full_name} username={p.username} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{p.full_name || p.username}</p>
                      <p className="truncate text-[11px] text-muted-foreground">@{p.username}</p>
                    </div>
                    <Badge variant="outline" className="text-[10px]">View</Badge>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-border bg-card/85 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold">Suggested Communities</h2>
              <Link href="/groups" className="text-xs text-brand-cyan hover:underline">See all</Link>
            </div>
            {suggestedGroups.length === 0 ? (
              <p className="text-xs text-muted-foreground">No communities yet.</p>
            ) : (
              <div className="space-y-2.5">
                {suggestedGroups.map((g) => (
                  <Link
                    key={g.id}
                    href={`/groups/${g.id}`}
                    className="block rounded-xl border border-border/70 p-2.5 hover:border-brand-cyan/40"
                  >
                    <p className="truncate text-xs font-semibold">{g.name}</p>
                    <p className="text-[11px] text-muted-foreground">{g.members_count} members • {g.category}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 flex items-center justify-around border-t border-border bg-card/95 px-2 py-2 backdrop-blur-xl lg:hidden">
        <Link href="/home" className={cn('flex flex-col items-center gap-0.5 text-[10px]', pathname === '/home' ? 'text-brand-cyan' : 'text-muted-foreground')}>
          <Home className="h-5 w-5" />
          <span>Home</span>
        </Link>
        <Link href="/search" className={cn('flex flex-col items-center gap-0.5 text-[10px]', pathname === '/search' ? 'text-brand-cyan' : 'text-muted-foreground')}>
          <Search className="h-5 w-5" />
          <span>Search</span>
        </Link>
        <Link href="/home?compose=1" className="flex h-10 w-10 items-center justify-center rounded-full bg-adx-gradient text-white shadow-adx-glow" aria-label="Create Post">
          <PlusSquare className="h-5 w-5" />
        </Link>
        <Link href="/messages" className={cn('flex flex-col items-center gap-0.5 text-[10px]', pathname.startsWith('/messages') ? 'text-brand-cyan' : 'text-muted-foreground')}>
          <MessageCircle className="h-5 w-5" />
          <span>Chat</span>
        </Link>
        <Link href={profileHref} className={cn('flex flex-col items-center gap-0.5 text-[10px]', pathname.startsWith('/profile') ? 'text-brand-cyan' : 'text-muted-foreground')}>
          <User className="h-5 w-5" />
          <span>Profile</span>
        </Link>
      </nav>

      <AIAssistantModal open={aiOpen} onClose={() => setAiOpen(false)} />
    </div>
  );
}

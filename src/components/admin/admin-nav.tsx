'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  FileWarning,
  Flag,
  Layers,
  Settings,
  BarChart3,
  ArrowLeft,
} from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { UserRole } from '@/types/database';

const LINKS = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/posts', label: 'Posts', icon: FileWarning },
  { href: '/admin/reports', label: 'Reports', icon: Flag },
  { href: '/admin/groups', label: 'Groups', icon: Layers },
  { href: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/admin/settings', label: 'Platform Settings', icon: Settings },
];

export function AdminNav({ role, children }: { role: UserRole; children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-brand-black text-white">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-brand-bg/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <AdxLogo href="/admin" size="sm" />
            <Badge variant="default" className="uppercase">{role}</Badge>
          </div>
          <Link href="/home" className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-cyan hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to App
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-12">
        <aside className="space-y-1 lg:col-span-3">
          {LINKS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition',
                  active
                    ? 'bg-adx-gradient text-white'
                    : 'text-brand-secondary hover:bg-white/5 hover:text-white'
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </aside>
        <main className="min-w-0 lg:col-span-9">{children}</main>
      </div>
    </div>
  );
}

import Link from 'next/link';
import Image from 'next/image';
import {
  Sparkles,
  Share2,
  Users,
  Video,
  ShoppingBag,
  ShieldCheck,
  Globe2,
  Zap,
  Lock,
  Infinity as InfinityIcon,
  ArrowRight,
  CheckCircle2,
} from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { InstallAppButton } from '@/components/pwa/pwa-provider';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { getSessionContext } from '@/lib/auth/session';

const FEATURES = [
  {
    icon: Sparkles,
    title: 'AI-Powered Experience',
    description: 'Modular AI assistant for post ideas, smart captions, hashtags, rewriting, and thread summaries.',
  },
  {
    icon: Share2,
    title: 'Share Anything',
    description: 'Rich text, multi-image galleries, HD videos, link previews, hashtags, mentions, and 24h stories.',
  },
  {
    icon: Users,
    title: 'Join Communities',
    description: 'Public & private groups with member roles, moderator controls, announcements, and discussions.',
  },
  {
    icon: Video,
    title: 'Short Reels & Stories',
    description: 'Full-screen vertical video feed and ephemeral 24-hour stories with reactions and replies.',
  },
  {
    icon: ShoppingBag,
    title: 'Smart Marketplace',
    description: 'Discover local and community listings, filter by category, and message sellers directly.',
  },
  {
    icon: ShieldCheck,
    title: 'Private & Secure',
    description: 'Enforced PostgreSQL Row Level Security, private encrypted-bucket chat files, and role-based moderation.',
  },
];

const PILLARS = [
  { icon: Globe2, label: 'Global Access' },
  { icon: Zap, label: 'Fast & Reliable' },
  { icon: Lock, label: 'Privacy First' },
  { icon: InfinityIcon, label: 'Unlimited Possibilities' },
];

export default async function LandingPage() {
  const configured = isSupabaseConfigured();
  const session = configured ? await getSessionContext() : null;

  return (
    <div className="min-h-screen bg-brand-black text-white">
      {/* Ambient Cyber Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-brand-cyan/10 blur-[140px]" />
        <div className="absolute bottom-0 left-0 h-[400px] w-[500px] rounded-full bg-brand-green/10 blur-[140px]" />
      </div>

      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-black/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <AdxLogo href="/" size="sm" showTagline />
          <nav className="hidden items-center gap-6 text-sm font-medium text-brand-secondary md:flex">
            <Link href="/explore" className="transition hover:text-white">
              Explore
            </Link>
            <Link href="/about" className="transition hover:text-white">
              About
            </Link>
            <Link href="/privacy" className="transition hover:text-white">
              Privacy
            </Link>
            <Link href="/terms" className="transition hover:text-white">
              Terms
            </Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <InstallAppButton className="hidden border-white/20 sm:inline-flex" />
            {session ? (
              <Link href="/home">
                <Button size="sm" className="gap-1.5">
                  Open Feed <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button variant="ghost" size="sm" className="text-brand-secondary hover:text-white">
                    Sign In
                  </Button>
                </Link>
                <Link href="/signup">
                  <Button size="sm">Join ADX Connect</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10">
        <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-6">
              <Badge variant="default" className="px-3 py-1 text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Connect the World Through Smarter Social Networking
              </Badge>

              <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
                The Next-Generation{' '}
                <span className="adx-gradient-text">Global Social Platform</span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-brand-secondary sm:text-lg">
                More than a social network — a smarter, real-time ecosystem for creators,
                communities, businesses, and global conversations. Powered by Supabase
                PostgreSQL, Realtime messaging, and modular AI assistance.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link href={session ? '/home' : '/signup'}>
                  <Button size="lg" className="rounded-full px-7 text-base">
                    {session ? 'Go to Your Feed' : 'Join ADX Connect Today'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/explore">
                  <Button variant="outline" size="lg" className="rounded-full border-white/20 px-6">
                    Explore Public Feed
                  </Button>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-brand-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  Real-time Messenger & Notifications
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-brand-cyan" />
                  Groups, Reels, Events & Marketplace
                </span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-3xl border border-brand-cyan/30 bg-brand-bg p-2 shadow-adx-glow">
                <div className="relative aspect-[16/9] w-full overflow-hidden rounded-2xl">
                  <Image
                    src="/brand/adx-hero.jpg"
                    alt="ADX Connect Platform Preview across Desktop and Mobile"
                    fill
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="object-cover"
                    priority
                  />
                </div>
              </div>
            </div>
          </div>

          {/* 4 Pillars Bar */}
          <div className="mt-14 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-brand-bg/70 p-4 backdrop-blur-md sm:grid-cols-4">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.label} className="flex items-center justify-center gap-2.5 py-2 text-sm font-semibold text-white">
                  <Icon className="h-4 w-4 text-brand-cyan" />
                  <span>{pillar.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Feature Grid */}
        <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="mb-10 max-w-2xl">
            <h2 className="text-2xl font-bold sm:text-3xl">
              Everything You Need to <span className="adx-gradient-text">Connect, Share & Grow</span>
            </h2>
            <p className="mt-2 text-sm text-brand-secondary sm:text-base">
              Built with production-grade security, responsive desktop & mobile layouts, and full backend persistence.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="group rounded-2xl border border-white/10 bg-brand-bg/80 p-6 transition hover:border-brand-cyan/40 hover:shadow-adx-glow"
                >
                  <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-adx-gradient text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-semibold text-white">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-brand-secondary">
                    {feat.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* CTA Banner */}
        <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 rounded-3xl border border-brand-cyan/30 bg-gradient-to-r from-brand-green/20 via-brand-bg to-brand-blue/20 p-8 text-center sm:flex-row sm:text-left">
            <div>
              <h2 className="text-2xl font-bold">Ready to join ADX Connect?</h2>
              <p className="mt-1 text-sm text-brand-secondary">
                Create your profile in seconds and connect with communities worldwide.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/signup">
                <Button size="lg" className="rounded-full px-7">
                  Create Free Account
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="secondary" size="lg" className="rounded-full px-6">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-brand-bg/60 py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-brand-secondary sm:flex-row sm:px-6">
          <div className="flex items-center gap-3">
            <AdxLogo href="/" size="sm" showText={false} />
            <span>© {new Date().getFullYear()} ADX Connect • Connect • Share • Grow</span>
          </div>
          <div className="flex items-center gap-5">
            <Link href="/about" className="hover:text-white">About</Link>
            <Link href="/explore" className="hover:text-white">Explore</Link>
            <Link href="/privacy" className="hover:text-white">Privacy</Link>
            <Link href="/terms" className="hover:text-white">Terms</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

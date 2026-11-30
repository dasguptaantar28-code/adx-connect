import Link from 'next/link';
import { Globe2, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Button } from '@/components/ui/button';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-brand-black text-white">
      <header className="border-b border-white/10 bg-brand-black/80 px-4 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <AdxLogo href="/" size="sm" />
          <Link href="/signup"><Button size="sm">Join ADX Connect</Button></Link>
        </div>
      </header>
      <main className="mx-auto max-w-4xl space-y-10 px-4 py-14">
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-cyan">About ADX Connect</p>
          <h1 className="text-4xl font-extrabold">Connect the World Through Smarter Social Networking</h1>
          <p className="text-base leading-relaxed text-brand-secondary">
            ADX Connect is built for global creators, communities, professionals, and businesses who want
            real-time social connection without sacrificing privacy, security, or control.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {[
            { icon: Globe2, title: 'Global Reach', text: 'Real-time feeds, stories, short reels, events, and marketplace tools built for fast worldwide access.' },
            { icon: ShieldCheck, title: 'Privacy & RLS First', text: 'Every table and private chat attachment is protected with PostgreSQL Row Level Security.' },
            { icon: Sparkles, title: 'Modular AI Layer', text: 'Server-side AI assistance for post drafting, hashtags, summaries, and human-reviewed safety triage.' },
            { icon: Users, title: 'Community Ownership', text: 'Public and private groups with transparent moderation, announcements, and member roles.' },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="rounded-2xl border border-white/10 bg-brand-bg p-6">
                <Icon className="mb-3 h-6 w-6 text-brand-cyan" />
                <h2 className="text-lg font-semibold">{item.title}</h2>
                <p className="mt-2 text-sm text-brand-secondary">{item.text}</p>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}

import Link from 'next/link';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Button } from '@/components/ui/button';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-brand-black text-white">
      <header className="border-b border-white/10 bg-brand-black/80 px-4 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <AdxLogo href="/" size="sm" />
          <Link href="/"><Button variant="ghost" size="sm">Home</Button></Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-brand-secondary">
        <h1 className="text-3xl font-bold text-white">Privacy Policy</h1>
        <p>Last updated: November 2026</p>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">1. Data We Collect</h2>
          <p>
            ADX Connect collects account credentials via Supabase Auth, profile details you provide
            (username, display name, bio, avatar), posts, media uploads, messages, and safety reports.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">2. Access Controls & Private Messaging</h2>
          <p>
            Private conversations and message attachments are stored in private storage buckets and protected
            with database Row Level Security so only conversation participants can access them.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">3. Account Control & Deletion</h2>
          <p>
            You can update your privacy visibility, block users, manage notification preferences, or delete
            your account at any time from Settings.
          </p>
        </section>
      </main>
    </div>
  );
}

import Link from 'next/link';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Button } from '@/components/ui/button';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-brand-black text-white">
      <header className="border-b border-white/10 bg-brand-black/80 px-4 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <AdxLogo href="/" size="sm" />
          <Link href="/"><Button variant="ghost" size="sm">Home</Button></Link>
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-12 text-sm leading-relaxed text-brand-secondary">
        <h1 className="text-3xl font-bold text-white">Terms & Conditions</h1>
        <p>Last updated: November 2026</p>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">1. Community Standards</h2>
          <p>
            By using ADX Connect, you agree not to publish unlawful, abusive, harassing, fraudulent, or
            spam content. Moderators and administrators review reported content and may suspend or ban
            accounts that violate these standards.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">2. Marketplace Disclaimer</h2>
          <p>
            The ADX Connect Marketplace facilitates discovery between community members. ADX Connect does
            not process payments or guarantee third-party transactions.
          </p>
        </section>
        <section className="space-y-2">
          <h2 className="text-lg font-semibold text-white">3. Content Ownership</h2>
          <p>
            You retain ownership of content you post and grant ADX Connect a limited license to host and
            display it according to your chosen visibility settings.
          </p>
        </section>
      </main>
    </div>
  );
}

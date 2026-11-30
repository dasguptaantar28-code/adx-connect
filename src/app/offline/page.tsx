'use client';

import { WifiOff, RefreshCw } from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Button } from '@/components/ui/button';

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-black px-4 text-center text-white">
      <AdxLogo href="/" size="lg" showTagline />
      <div className="mt-8 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-cyan/15 text-brand-cyan">
        <WifiOff className="h-7 w-7" />
      </div>
      <h1 className="mt-4 text-2xl font-bold">You are offline</h1>
      <p className="mt-2 max-w-sm text-sm text-brand-secondary">
        Check your internet connection to sync your ADX Connect feed, messages, and notifications.
      </p>
      <Button className="mt-6" onClick={() => window.location.reload()}>
        <RefreshCw className="h-4 w-4" /> Try Again
      </Button>
    </div>
  );
}

'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/toast';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaContextValue {
  canInstall: boolean;
  isStandalone: boolean;
  promptInstall: () => Promise<void>;
}

const PwaContext = createContext<PwaContextValue>({
  canInstall: false,
  isStandalone: false,
  promptInstall: async () => {},
});

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIsStandalone(standalone);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {
        // Service worker registration failed silently in unsupported contexts
      });
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const promptInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
        toast({ title: 'ADX Connect App installed!', tone: 'success' });
      }
      return;
    }

    toast({
      title: 'Install ADX Connect App',
      description:
        'In Chrome/Edge click the Install icon in the address bar; on iOS Safari tap Share → Add to Home Screen.',
      tone: 'info',
    });
  };

  return (
    <PwaContext.Provider
      value={{
        canInstall: Boolean(deferredPrompt),
        isStandalone,
        promptInstall,
      }}
    >
      {children}
    </PwaContext.Provider>
  );
}

export function InstallAppButton({
  size = 'sm',
  variant = 'outline',
  className,
}: {
  size?: 'sm' | 'default' | 'lg';
  variant?: 'default' | 'secondary' | 'outline' | 'ghost';
  className?: string;
}) {
  const { isStandalone, promptInstall } = useContext(PwaContext);
  if (isStandalone) return null;

  return (
    <Button type="button" size={size} variant={variant} onClick={promptInstall} className={className}>
      <Download className="h-3.5 w-3.5 text-brand-cyan" />
      <span>Install App</span>
    </Button>
  );
}

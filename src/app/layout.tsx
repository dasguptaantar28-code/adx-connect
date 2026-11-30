import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, Inter } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { ToastProvider } from '@/components/ui/toast';
import { PwaProvider } from '@/components/pwa/pwa-provider';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
});

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

export const viewport: Viewport = {
  themeColor: '#050807',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  applicationName: 'ADX Connect',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'ADX Connect',
  },
  title: {
    default: 'ADX Connect — Connect • Share • Grow',
    template: '%s | ADX Connect',
  },
  description:
    'The Next Generation of Global Social Networking. Connect with creators, communities, real-time messaging, groups, marketplace, and modular AI tools.',
  openGraph: {
    title: 'ADX Connect — The Next-Generation Global Social Media Platform',
    description: 'Connect • Share • Grow — Smarter social networking for global creators, communities, and businesses.',
    type: 'website',
    siteName: 'ADX Connect',
    images: [{ url: '/brand/adx-hero.jpg', width: 1200, height: 675, alt: 'ADX Connect Platform' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ADX Connect — Connect • Share • Grow',
    description: 'The Next Generation of Global Social Networking.',
    images: ['/brand/adx-hero.jpg'],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className={`${jakarta.variable} ${inter.variable} min-h-screen font-sans`}>
        <ThemeProvider>
          <ToastProvider>
            <PwaProvider>{children}</PwaProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

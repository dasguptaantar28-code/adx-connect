import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'ADX Connect — Connect • Share • Grow',
    short_name: 'ADX Connect',
    description:
      'The Next Generation of Global Social Networking. Real-time messaging, communities, reels, stories, marketplace, events, and AI tools.',
    start_url: '/home',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#050807',
    theme_color: '#050807',
    categories: ['social', 'communication', 'networking'],
    icons: [
      {
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
    shortcuts: [
      {
        name: 'Social Feed',
        short_name: 'Feed',
        url: '/home',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Messages',
        short_name: 'Chat',
        url: '/messages',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Reels',
        short_name: 'Reels',
        url: '/reels',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
      {
        name: 'Explore',
        short_name: 'Explore',
        url: '/explore',
        icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }],
      },
    ],
  };
}

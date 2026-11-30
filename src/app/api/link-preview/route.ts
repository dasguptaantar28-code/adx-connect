import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

function isPrivateOrBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }
  if (/^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(lower)) {
    return true;
  }
  return false;
}

function extractMeta(html: string, name: string): string | null {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${name}["'][^>]+content=["']([^"']+)["']`,
    'i'
  );
  const match = html.match(re);
  return match?.[1]?.trim() ?? null;
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: 'Not configured' }, { status: 503 });
  }
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { url } = (await request.json()) as { url?: string };
    if (!url) return NextResponse.json({ error: 'Missing URL' }, { status: 400 });
    const parsed = new URL(url);
    if ((parsed.protocol !== 'http:' && parsed.protocol !== 'https:') || isPrivateOrBlockedHost(parsed.hostname)) {
      return NextResponse.json({ error: 'Blocked or invalid URL' }, { status: 400 });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': 'ADXConnectLinkPreview/1.0' },
    });
    clearTimeout(timer);

    if (!res.ok) {
      return NextResponse.json({ url: parsed.toString(), title: parsed.hostname, description: null, image: null });
    }
    const html = (await res.text()).slice(0, 120_000);
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    const title = extractMeta(html, 'og:title') || titleMatch?.[1]?.trim() || parsed.hostname;
    const description = extractMeta(html, 'og:description') || extractMeta(html, 'description');
    const image = extractMeta(html, 'og:image');

    return NextResponse.json({
      url: parsed.toString(),
      title: title.slice(0, 160),
      description: description ? description.slice(0, 260) : null,
      image: image && image.startsWith('http') ? image : null,
    });
  } catch {
    return NextResponse.json({ error: 'Could not load link preview' }, { status: 422 });
  }
}

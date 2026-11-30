const SAFE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const SAFE_VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];
const SAFE_DOC_TYPES = ['application/pdf', 'text/plain'];

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateUploadFile(
  file: File,
  kind: 'avatar' | 'cover' | 'post' | 'story' | 'reel' | 'message' | 'group' | 'marketplace'
): FileValidationResult {
  const limits: Record<typeof kind, { maxBytes: number; mimes: string[] }> = {
    avatar: { maxBytes: 5 * 1024 * 1024, mimes: SAFE_IMAGE_TYPES },
    cover: { maxBytes: 10 * 1024 * 1024, mimes: ['image/jpeg', 'image/png', 'image/webp'] },
    post: { maxBytes: 50 * 1024 * 1024, mimes: [...SAFE_IMAGE_TYPES, 'video/mp4', 'video/webm'] },
    story: { maxBytes: 50 * 1024 * 1024, mimes: [...SAFE_IMAGE_TYPES, 'video/mp4', 'video/webm'] },
    reel: { maxBytes: 100 * 1024 * 1024, mimes: SAFE_VIDEO_TYPES },
    message: { maxBytes: 25 * 1024 * 1024, mimes: [...SAFE_IMAGE_TYPES, ...SAFE_DOC_TYPES, 'video/mp4'] },
    group: { maxBytes: 10 * 1024 * 1024, mimes: ['image/jpeg', 'image/png', 'image/webp'] },
    marketplace: { maxBytes: 10 * 1024 * 1024, mimes: ['image/jpeg', 'image/png', 'image/webp'] },
  };

  const rule = limits[kind];
  if (!rule.mimes.includes(file.type)) {
    return { valid: false, error: `Unsupported file type (${file.type || 'unknown'}).` };
  }
  if (file.size > rule.maxBytes) {
    const maxMb = Math.round(rule.maxBytes / (1024 * 1024));
    return { valid: false, error: `File exceeds the ${maxMb}MB limit.` };
  }
  return { valid: true };
}

export function sanitizeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const candidate = trimmed.startsWith('http://') || trimmed.startsWith('https://')
      ? trimmed
      : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizePlainText(input: string, maxLength = 5000): string {
  return input
    .replace(/\u0000/g, '')
    .trim()
    .slice(0, maxLength);
}

// Simple per-process sliding-window rate limiter for API route handlers
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number
): { allowed: boolean; remaining: number; resetAfterMs: number } {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= limit) {
    const oldest = timestamps[0] ?? now;
    return {
      allowed: false,
      remaining: 0,
      resetAfterMs: Math.max(0, windowMs - (now - oldest)),
    };
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  return {
    allowed: true,
    remaining: limit - timestamps.length,
    resetAfterMs: windowMs,
  };
}

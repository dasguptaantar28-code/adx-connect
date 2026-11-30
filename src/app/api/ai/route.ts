import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { runAITask, getAIConfigStatus } from '@/lib/ai/service';
import { checkRateLimit } from '@/lib/security/validation';

const aiRequestSchema = z.object({
  task: z.enum([
    'assistant',
    'post_ideas',
    'caption',
    'hashtags',
    'rewrite',
    'summarize',
    'discover',
    'moderation_triage',
  ]),
  prompt: z.string().min(1).max(3000),
  context: z.string().max(4000).optional(),
});

export async function GET() {
  return NextResponse.json(getAIConfigStatus());
}

export async function POST(request: Request) {
  const supabase = await createServerSupabaseClient();
  if (!supabase) {
    return NextResponse.json(
      { configured: false, error: 'Supabase not configured.' },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rate = checkRateLimit(`ai:${user.id}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please wait a moment before trying again.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = aiRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
  }

  if (parsed.data.task === 'moderation_triage') {
    const { data: roleRow } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle();
    const role = (roleRow as { role?: string } | null)?.role ?? 'user';
    if (!['moderator', 'admin', 'super_admin'].includes(role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const result = await runAITask(parsed.data);
  return NextResponse.json(result);
}

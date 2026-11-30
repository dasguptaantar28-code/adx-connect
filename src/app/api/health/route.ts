import { NextResponse } from 'next/server';
import { isSupabaseConfigured, isServiceRoleConfigured } from '@/lib/supabase/config';
import { getAIConfigStatus } from '@/lib/ai/service';

export async function GET() {
  const ai = getAIConfigStatus();
  return NextResponse.json({
    status: 'ok',
    service: 'adx-connect',
    supabaseConfigured: isSupabaseConfigured(),
    serviceRoleConfigured: isServiceRoleConfigured(),
    aiConfigured: ai.configured,
    aiProvider: ai.provider,
    timestamp: new Date().toISOString(),
  });
}

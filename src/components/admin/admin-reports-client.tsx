'use client';

import { useState } from 'react';
import { Check, X, Sparkles, Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { formatRelativeTime } from '@/lib/utils';
import type { Report } from '@/types/database';

export function AdminReportsClient({
  reviewerId,
  initialReports,
}: {
  reviewerId: string;
  initialReports: Report[];
}) {
  const { toast } = useToast();
  const [reports, setReports] = useState(initialReports);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [triagingId, setTriagingId] = useState<string | null>(null);

  const updateReport = async (id: string, status: 'resolved' | 'dismissed') => {
    const supabase = createClient();
    if (!supabase) return;
    const { error } = await supabase
      .from('reports')
      .update({
        status,
        reviewed_by: reviewerId,
        resolution_notes: notes[id]?.trim() || null,
      })
      .eq('id', id);
    if (error) {
      toast({ title: 'Update failed', description: error.message, tone: 'error' });
      return;
    }
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    toast({ title: `Report marked ${status}`, tone: 'success' });
  };

  const runAITriage = async (report: Report) => {
    setTriagingId(report.id);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          task: 'moderation_triage',
          prompt: `Target: ${report.target_type} (${report.target_id})\nReason: ${report.reason}\nDetails: ${report.details || 'None'}`,
        }),
      });
      const data = (await res.json()) as { configured?: boolean; content?: string; error?: string };
      if (!data.configured) {
        toast({ title: 'AI not configured', description: data.error, tone: 'info' });
      } else if (data.content) {
        const supabase = createClient();
        await supabase?.from('reports').update({ ai_notes: data.content }).eq('id', report.id);
        setReports((prev) =>
          prev.map((r) => (r.id === report.id ? { ...r, ai_notes: data.content ?? null } : r))
        );
      }
    } finally {
      setTriagingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Reports Management</h1>
        <p className="text-sm text-brand-secondary">
          Human moderation queue with optional AI safety triage assistance.
        </p>
      </div>

      <div className="space-y-3">
        {reports.length === 0 ? (
          <p className="text-sm text-brand-secondary">No reports filed yet.</p>
        ) : (
          reports.map((report) => (
            <Card key={report.id} className="border-white/10 bg-brand-bg/90">
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{report.target_type}</Badge>
                    <Badge variant={report.status === 'pending' ? 'destructive' : 'green'}>
                      {report.status}
                    </Badge>
                    <span className="text-xs text-brand-secondary">
                      by @{report.reporter?.username || 'user'} • {formatRelativeTime(report.created_at)}
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => runAITriage(report)}
                    disabled={triagingId === report.id}
                  >
                    {triagingId === report.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-brand-cyan" />
                    )}
                    AI Triage (Human Review)
                  </Button>
                </div>

                <p className="text-sm font-semibold">{report.reason}</p>
                {report.details && <p className="text-xs text-brand-secondary">{report.details}</p>}

                {report.ai_notes && (
                  <div className="rounded-xl border border-brand-cyan/30 bg-brand-cyan/10 p-3 text-xs">
                    <p className="font-semibold text-brand-cyan">AI Triage Advisory (Requires Human Decision):</p>
                    <p className="mt-1 whitespace-pre-wrap">{report.ai_notes}</p>
                  </div>
                )}

                {report.status === 'pending' && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Input
                      value={notes[report.id] || ''}
                      onChange={(e) => setNotes((prev) => ({ ...prev, [report.id]: e.target.value }))}
                      placeholder="Resolution notes..."
                      className="h-8 flex-1 text-xs"
                    />
                    <Button size="sm" onClick={() => updateReport(report.id, 'resolved')}>
                      <Check className="h-3.5 w-3.5" /> Resolve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => updateReport(report.id, 'dismissed')}>
                      <X className="h-3.5 w-3.5" /> Dismiss
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}

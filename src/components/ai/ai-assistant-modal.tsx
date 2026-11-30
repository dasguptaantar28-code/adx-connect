'use client';

import { useEffect, useState } from 'react';
import { Sparkles, Loader2, Copy, Check, AlertCircle, Wand2 } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';

type AITask = 'assistant' | 'post_ideas' | 'caption' | 'hashtags' | 'rewrite' | 'discover';

const TASK_OPTIONS: Array<{ id: AITask; label: string; placeholder: string }> = [
  { id: 'assistant', label: 'Ask ADX AI', placeholder: 'Ask anything about creators, tech, community strategy...' },
  { id: 'post_ideas', label: 'Post Ideas', placeholder: 'Enter your niche or topic (e.g. AI startups, photography)...' },
  { id: 'caption', label: 'Captions', placeholder: 'Describe your photo or video to generate captions...' },
  { id: 'hashtags', label: 'Hashtags', placeholder: 'Paste your draft post to get relevant hashtags...' },
  { id: 'rewrite', label: 'Rewrite', placeholder: 'Paste text you want polished for clarity and engagement...' },
  { id: 'discover', label: 'Discover Topics', placeholder: 'Share your interests to discover communities & creators...' },
];

interface AIAssistantModalProps {
  open: boolean;
  onClose: () => void;
  initialPrompt?: string;
  initialTask?: AITask;
  onApplyText?: (text: string) => void;
}

export function AIAssistantModal({
  open,
  onClose,
  initialPrompt = '',
  initialTask = 'assistant',
  onApplyText,
}: AIAssistantModalProps) {
  const { toast } = useToast();
  const [task, setTask] = useState<AITask>(initialTask);
  const [prompt, setPrompt] = useState(initialPrompt);
  const [output, setOutput] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [provider, setProvider] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTask(initialTask);
    if (initialPrompt) setPrompt(initialPrompt);
    fetch('/api/ai')
      .then((r) => r.json())
      .then((data: { configured?: boolean; provider?: string | null }) => {
        setConfigured(Boolean(data.configured));
        setProvider(data.provider ?? null);
      })
      .catch(() => setConfigured(false));
  }, [open, initialPrompt, initialTask]);

  const handleRun = async () => {
    if (!prompt.trim()) return;
    setLoading(true);
    setOutput(null);
    try {
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ task, prompt: prompt.trim() }),
      });
      const data = (await res.json()) as {
        configured?: boolean;
        content?: string | null;
        error?: string;
      };
      if (data.configured === false) {
        setConfigured(false);
        toast({ title: 'AI Provider Not Configured', description: data.error, tone: 'info' });
      } else if (data.error) {
        toast({ title: 'AI request failed', description: data.error, tone: 'error' });
      } else if (data.content) {
        setOutput(data.content);
      }
    } catch {
      toast({ title: 'Network error', description: 'Could not reach AI service.', tone: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const copyOutput = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const activeTask = TASK_OPTIONS.find((t) => t.id === task) ?? TASK_OPTIONS[0];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="ADX AI Studio"
      description="Server-side AI assistant for content creation, rewriting, and discovery."
      className="max-w-xl"
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex flex-wrap gap-1.5">
            {TASK_OPTIONS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTask(item.id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  task === item.id
                    ? 'bg-adx-gradient text-white'
                    : 'border border-border bg-secondary/50 text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          {provider && <Badge variant="green">{provider}</Badge>}
        </div>

        {configured === false && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <p className="font-semibold">AI Provider Not Connected</p>
              <p className="mt-0.5 text-amber-200/80">
                Configure an AI provider (<code>openai</code>, <code>gemini</code>, or{' '}
                <code>anthropic</code>) in your server environment variables to activate live AI
                generation. Keys are never exposed to the browser.
              </p>
            </div>
          </div>
        )}

        <Textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={activeTask.placeholder}
          className="min-h-[110px]"
        />

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          <Button onClick={handleRun} disabled={loading || !prompt.trim()}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            Generate
          </Button>
        </div>

        {output && (
          <div className="space-y-3 rounded-2xl border border-brand-cyan/30 bg-background/70 p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-cyan">
                <Sparkles className="h-3.5 w-3.5" /> AI Output
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="ghost" onClick={copyOutput}>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                {onApplyText && (
                  <Button
                    size="sm"
                    onClick={() => {
                      onApplyText(output);
                      onClose();
                    }}
                  >
                    Use in Post
                  </Button>
                )}
              </div>
            </div>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-foreground">{output}</p>
          </div>
        )}
      </div>
    </Dialog>
  );
}

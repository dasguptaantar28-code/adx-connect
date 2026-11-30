'use client';

import React, { useState } from 'react';
import { Megaphone, Settings, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import type { AdminAnnouncement } from '@/types/database';

export function AdminSettingsClient({
  adminId,
  initialAnnouncements,
  initialRegistrationOpen,
  initialMaintenanceMode,
}: {
  adminId: string;
  initialAnnouncements: AdminAnnouncement[];
  initialRegistrationOpen: boolean;
  initialMaintenanceMode: boolean;
}) {
  const { toast } = useToast();
  const [announcements, setAnnouncements] = useState(initialAnnouncements);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [severity, setSeverity] = useState<AdminAnnouncement['severity']>('info');
  const [publishing, setPublishing] = useState(false);

  const [registrationOpen, setRegistrationOpen] = useState(initialRegistrationOpen);
  const [maintenanceMode, setMaintenanceMode] = useState(initialMaintenanceMode);
  const [savingConfig, setSavingConfig] = useState(false);

  const publishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase || !title.trim() || !content.trim()) return;
    setPublishing(true);
    const { data, error } = await supabase
      .from('admin_announcements')
      .insert({
        author_id: adminId,
        title: title.trim(),
        content: content.trim(),
        severity,
        is_active: true,
      })
      .select('*')
      .single();
    setPublishing(false);
    if (error || !data) {
      toast({ title: 'Failed to publish', description: error?.message, tone: 'error' });
      return;
    }
    setAnnouncements((prev) => [data as AdminAnnouncement, ...prev]);
    setTitle('');
    setContent('');
    toast({ title: 'Announcement published', tone: 'success' });
  };

  const savePlatformConfig = async () => {
    const supabase = createClient();
    if (!supabase) return;
    setSavingConfig(true);
    const { error } = await supabase.from('platform_settings').upsert({
      key: 'general',
      value: { registration_open: registrationOpen, maintenance_mode: maintenanceMode },
      updated_by: adminId,
    });
    setSavingConfig(false);
    if (error) {
      toast({ title: 'Could not save config', description: error.message, tone: 'error' });
      return;
    }
    toast({ title: 'Platform configuration saved', tone: 'success' });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Platform Configuration</h1>
        <p className="text-sm text-brand-secondary">Publish global announcements and manage site flags.</p>
      </div>

      <Card className="border-white/10 bg-brand-bg/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Settings className="h-4 w-4 text-brand-cyan" /> General Controls
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={registrationOpen} onChange={(e) => setRegistrationOpen(e.target.checked)} />
            <span>Allow new user registrations</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={maintenanceMode} onChange={(e) => setMaintenanceMode(e.target.checked)} />
            <span>Maintenance banner active</span>
          </label>
          <Button size="sm" onClick={savePlatformConfig} disabled={savingConfig}>
            {savingConfig && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Save Configuration
          </Button>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-brand-bg/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Megaphone className="h-4 w-4 text-brand-cyan" /> Publish Platform Announcement
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={publishAnnouncement} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Announcement title" className="sm:col-span-2" required />
              <select value={severity} onChange={(e) => setSeverity(e.target.value as AdminAnnouncement['severity'])} className="rounded-xl border border-input bg-background px-3 py-2 text-sm">
                <option value="info">Info</option>
                <option value="update">Update</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <Textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Announcement message..." required />
            <Button type="submit" size="sm" disabled={publishing}>
              {publishing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Publish Announcement
            </Button>
          </form>

          <div className="space-y-2 pt-2">
            {announcements.map((a) => (
              <div key={a.id} className="rounded-xl border border-white/10 p-3 text-xs">
                <p className="font-bold">{a.title} ({a.severity})</p>
                <p className="mt-1 text-brand-secondary">{a.content}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

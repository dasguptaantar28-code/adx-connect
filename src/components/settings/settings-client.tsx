'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Shield, Bell, Palette, Trash2, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useTheme } from '@/components/providers/theme-provider';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import type { UserSettings } from '@/types/database';

interface SettingsClientProps {
  userId: string;
  email: string;
  initialSettings: UserSettings | null;
}

export function SettingsClient({ userId, email, initialSettings }: SettingsClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const [settings, setSettings] = useState<Partial<UserSettings>>(
    initialSettings ?? {
      profile_visibility: 'public',
      allow_messages_from: 'everyone',
      show_online_status: true,
      notify_likes: true,
      notify_comments: true,
      notify_follows: true,
      notify_messages: true,
      notify_groups: true,
      ai_suggestions_enabled: true,
    }
  );
  const [saving, setSaving] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [updatingPw, setUpdatingPw] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSave = async () => {
    const supabase = createClient();
    if (!supabase) return;
    setSaving(true);
    const { error } = await supabase
      .from('user_settings')
      .upsert({ user_id: userId, ...settings, theme });
    setSaving(false);
    if (error) {
      toast({ title: 'Could not save settings', description: error.message, tone: 'error' });
      return;
    }
    toast({ title: 'Settings saved', tone: 'success' });
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      toast({ title: 'Password must be at least 8 characters', tone: 'error' });
      return;
    }
    const supabase = createClient();
    if (!supabase) return;
    setUpdatingPw(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setUpdatingPw(false);
    if (error) {
      toast({ title: 'Password update failed', description: error.message, tone: 'error' });
      return;
    }
    setNewPassword('');
    toast({ title: 'Password updated', tone: 'success' });
  };

  const handleDeleteAccount = async () => {
    if (!confirm('Are you sure you want to permanently delete your ADX Connect account? This cannot be undone.')) {
      return;
    }
    setDeleting(true);
    const res = await fetch('/api/account/delete', { method: 'DELETE' });
    const data = (await res.json()) as { deleted?: boolean; error?: string };
    setDeleting(false);
    if (!res.ok) {
      toast({ title: 'Account deletion unavailable', description: data.error, tone: 'error' });
      return;
    }
    toast({ title: 'Account deleted', tone: 'info' });
    router.push('/');
    router.refresh();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Account Settings</h1>
        <p className="text-sm text-muted-foreground">Manage appearance, privacy, notifications, and security for {email}.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="h-4 w-4 text-brand-cyan" /> Appearance
          </CardTitle>
          <CardDescription>Dark theme is default; switch anytime.</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-3">
          <Button variant={theme === 'dark' ? 'default' : 'outline'} size="sm" onClick={() => setTheme('dark')}>
            Dark Theme
          </Button>
          <Button variant={theme === 'light' ? 'default' : 'outline'} size="sm" onClick={() => setTheme('light')}>
            Light Theme
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Shield className="h-4 w-4 text-emerald-400" /> Privacy & AI Controls
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Profile Visibility</label>
              <select
                value={settings.profile_visibility}
                onChange={(e) => setSettings({ ...settings, profile_visibility: e.target.value as UserSettings['profile_visibility'] })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="public">Public</option>
                <option value="friends">Friends Only</option>
                <option value="private">Private</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">Who Can Message Me</label>
              <select
                value={settings.allow_messages_from}
                onChange={(e) => setSettings({ ...settings, allow_messages_from: e.target.value as UserSettings['allow_messages_from'] })}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="everyone">Everyone</option>
                <option value="friends">Friends Only</option>
                <option value="none">No One</option>
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(settings.show_online_status)}
              onChange={(e) => setSettings({ ...settings, show_online_status: e.target.checked })}
            />
            <span>Show online activity status in Messenger</span>
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={Boolean(settings.ai_suggestions_enabled)}
              onChange={(e) => setSettings({ ...settings, ai_suggestions_enabled: e.target.checked })}
            />
            <span>Enable AI discovery & writing suggestions</span>
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bell className="h-4 w-4 text-brand-cyan" /> Notification Preferences
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          {[
            { key: 'notify_likes', label: 'Likes on posts' },
            { key: 'notify_comments', label: 'Comments & replies' },
            { key: 'notify_follows', label: 'New followers' },
            { key: 'notify_messages', label: 'Direct & group messages' },
            { key: 'notify_groups', label: 'Group activity & invites' },
          ].map((item) => (
            <label key={item.key} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={Boolean(settings[item.key as keyof UserSettings])}
                onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Save All Preferences
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Lock className="h-4 w-4 text-amber-400" /> Security & Password
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePasswordChange} className="flex flex-wrap gap-2">
            <Input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 8 chars)"
              className="max-w-xs"
            />
            <Button type="submit" variant="secondary" disabled={updatingPw}>
              {updatingPw && <Loader2 className="h-4 w-4 animate-spin" />}
              Update Password
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="border-red-500/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-red-400">
            <Trash2 className="h-4 w-4" /> Danger Zone
          </CardTitle>
          <CardDescription>Permanently delete your account, profile, and content.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="destructive" onClick={handleDeleteAccount} disabled={deleting}>
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            Delete Account
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

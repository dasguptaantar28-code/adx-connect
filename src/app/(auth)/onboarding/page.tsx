'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Upload, Sparkles } from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Avatar } from '@/components/ui/avatar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { validateUploadFile, sanitizeExternalUrl } from '@/lib/security/validation';
import { onboardingSchema } from '@/schemas/auth';
import type { z } from 'zod';

type OnboardingForm = z.infer<typeof onboardingSchema>;

export default function OnboardingPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [userId, setUserId] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<OnboardingForm>({
    resolver: zodResolver(onboardingSchema),
  });

  useEffect(() => {
    const loadProfile = async () => {
      const supabase = createClient();
      if (!supabase) return;
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login');
        return;
      }
      setUserId(user.id);
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
      if (data) {
        setAvatarUrl(data.avatar_url);
        reset({
          full_name: data.full_name || '',
          username: data.username || '',
          bio: data.bio || '',
          location: data.location || '',
          website: data.website || '',
        });
      }
    };
    loadProfile();
  }, [reset, router]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !userId) return;
    const validation = validateUploadFile(file, 'avatar');
    if (!validation.valid) {
      toast({ title: 'Invalid image', description: validation.error, tone: 'error' });
      return;
    }

    const supabase = createClient();
    if (!supabase) return;
    setUploading(true);
    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${userId}/avatar-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true });
    if (error) {
      setUploading(false);
      toast({ title: 'Upload failed', description: error.message, tone: 'error' });
      return;
    }
    const { data: pub } = supabase.storage.from('avatars').getPublicUrl(path);
    setAvatarUrl(pub.publicUrl);
    setUploading(false);
    toast({ title: 'Profile photo uploaded', tone: 'success' });
  };

  const onSubmit = async (values: OnboardingForm) => {
    const supabase = createClient();
    if (!supabase || !userId) return;

    setSaving(true);
    const safeWebsite = sanitizeExternalUrl(values.website);
    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: values.full_name.trim(),
        username: values.username.toLowerCase().trim(),
        bio: values.bio.trim(),
        location: values.location.trim() || null,
        website: safeWebsite,
        avatar_url: avatarUrl,
        onboarding_completed: true,
      })
      .eq('id', userId);
    setSaving(false);

    if (error) {
      toast({ title: 'Could not save profile', description: error.message, tone: 'error' });
      return;
    }

    toast({ title: 'Welcome to ADX Connect!', tone: 'success' });
    router.push('/home');
    router.refresh();
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-black px-4 py-12">
      <div className="mb-6">
        <AdxLogo href="/" size="md" />
      </div>
      <Card className="w-full max-w-lg border-white/10 bg-brand-bg/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <Sparkles className="h-5 w-5 text-brand-cyan" /> Complete Your Profile
          </CardTitle>
          <CardDescription>Personalize how creators and communities see you on ADX Connect.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="flex items-center gap-4">
              <Avatar src={avatarUrl} name={watch('full_name')} username={watch('username')} size="xl" ring />
              <div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-secondary px-4 py-2 text-xs font-semibold hover:bg-secondary/80">
                  {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 text-brand-cyan" />}
                  {uploading ? 'Uploading...' : 'Upload Avatar'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleAvatarUpload} />
                </label>
                <p className="mt-1.5 text-xs text-muted-foreground">PNG, JPG, WEBP up to 5MB.</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-brand-secondary">Full Name</label>
                <Input {...register('full_name')} placeholder="Alex Johnson" />
                {errors.full_name && <p className="text-xs text-red-400">{errors.full_name.message}</p>}
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-brand-secondary">Username</label>
                <Input {...register('username')} placeholder="alex_johnson" />
                {errors.username && <p className="text-xs text-red-400">{errors.username.message}</p>}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-brand-secondary">Bio</label>
              <Textarea {...register('bio')} placeholder="Tell the world what you create, build, or care about..." />
              {errors.bio && <p className="text-xs text-red-400">{errors.bio.message}</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-brand-secondary">Location (optional)</label>
                <Input {...register('location')} placeholder="San Francisco, CA" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-brand-secondary">Website (optional)</label>
                <Input {...register('website')} placeholder="https://example.com" />
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={saving}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save & Enter ADX Connect
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

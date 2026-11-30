'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Mail, Lock, AlertTriangle } from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { getSupabasePublicEnv } from '@/lib/supabase/config';
import { loginSchema } from '@/schemas/auth';
import type { z } from 'zod';

type LoginForm = z.infer<typeof loginSchema>;

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next') || '/home';
  const setupRequired = searchParams.get('reason') === 'setup_required';
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState<boolean | null>(null);
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const { url, anonKey } = getSupabasePublicEnv();
    if (!url || !anonKey) return;
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { external?: { google?: boolean } } | null) => {
        if (data?.external) {
          setGoogleEnabled(Boolean(data.external.google));
        }
      })
      .catch(() => {
        // Ignore network errors; fallback check happens on click
      });
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginForm) => {
    const supabase = createClient();
    if (!supabase) {
      toast({
        title: 'Supabase not configured',
        description: 'Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to .env.local first.',
        tone: 'error',
      });
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: values.email,
      password: values.password,
    });
    setSubmitting(false);

    if (error) {
      if (error.message.toLowerCase().includes('email not confirmed')) {
        setUnconfirmedEmail(values.email);
      }
      toast({ title: 'Sign in failed', description: error.message, tone: 'error' });
      return;
    }

    setUnconfirmedEmail(null);
    toast({ title: 'Welcome back to ADX Connect', tone: 'success' });
    router.push(nextPath.startsWith('/') ? nextPath : '/home');
    router.refresh();
  };

  const handleResendConfirmation = async () => {
    if (!unconfirmedEmail) return;
    const supabase = createClient();
    if (!supabase) return;
    setResending(true);
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: unconfirmedEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
      },
    });
    setResending(false);
    if (error) {
      toast({ title: 'Could not resend email', description: error.message, tone: 'error' });
      return;
    }
    toast({
      title: 'Verification email sent',
      description: `Check ${unconfirmedEmail} (including Spam/Promotions) for the confirmation link.`,
      tone: 'success',
    });
  };

  const handleGoogleLogin = async () => {
    const supabase = createClient();
    if (!supabase) {
      toast({
        title: 'Supabase not configured',
        description: 'Configure Supabase environment variables to enable Google OAuth.',
        tone: 'error',
      });
      return;
    }

    if (googleEnabled === false) {
      toast({
        title: 'Google Sign-In is not enabled yet',
        description:
          'Enable Google under Supabase Dashboard → Authentication → Providers → Google, or sign in with Email & Password.',
        tone: 'info',
      });
      return;
    }

    setOauthLoading(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    if (error) {
      setOauthLoading(false);
      toast({ title: 'Google sign-in unavailable', description: error.message, tone: 'error' });
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-black px-4 py-12">
      <div className="mb-8">
        <AdxLogo href="/" size="lg" showTagline />
      </div>

      <Card className="w-full max-w-md border-white/10 bg-brand-bg/90">
        <CardHeader>
          <CardTitle className="text-2xl">Sign in to ADX Connect</CardTitle>
          <CardDescription>Access your feed, messages, communities, and AI tools.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {setupRequired && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                Supabase environment variables are not configured yet. Add{' '}
                <code>NEXT_PUBLIC_SUPABASE_URL</code> and{' '}
                <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> to enable authentication.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-brand-secondary" htmlFor="email">
                Email address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input id="email" type="email" placeholder="you@example.com" className="pl-9" {...register('email')} />
              </div>
              {errors.email && <p className="text-xs text-red-400">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-brand-secondary" htmlFor="password">
                  Password
                </label>
                <Link href="/forgot-password" className="text-xs text-brand-cyan hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input id="password" type="password" placeholder="••••••••" className="pl-9" {...register('password')} />
              </div>
              {errors.password && <p className="text-xs text-red-400">{errors.password.message}</p>}
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Sign In
            </Button>
          </form>

          {unconfirmedEmail && (
            <div className="space-y-2 rounded-xl border border-brand-cyan/30 bg-brand-cyan/10 p-3 text-xs">
              <p className="text-foreground">
                Your email <strong>{unconfirmedEmail}</strong> is not confirmed yet. Check your
                inbox or spam folder, or resend the link below.
              </p>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={handleResendConfirmation}
                disabled={resending}
              >
                {resending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Resend Verification Email
              </Button>
            </div>
          )}

          <div className="relative py-2">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-brand-bg px-2 text-muted-foreground">or continue with</span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={handleGoogleLogin}
            disabled={oauthLoading}
          >
            {oauthLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {googleEnabled === false
              ? 'Google Sign-In (Enable in Supabase Auth)'
              : 'Continue with Google'}
          </Button>

          <p className="text-center text-xs text-brand-secondary">
            New to ADX Connect?{' '}
            <Link href="/signup" className="font-semibold text-brand-cyan hover:underline">
              Create an account
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-brand-black" />}>
      <LoginContent />
    </Suspense>
  );
}

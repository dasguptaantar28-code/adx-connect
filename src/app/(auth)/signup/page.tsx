'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, User, AtSign, Mail, Lock } from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { signupSchema } from '@/schemas/auth';
import type { z } from 'zod';

type SignupForm = z.infer<typeof signupSchema>;

export default function SignupPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SignupForm>({
    resolver: zodResolver(signupSchema),
  });

  const onSubmit = async (values: SignupForm) => {
    const supabase = createClient();
    if (!supabase) {
      toast({
        title: 'Supabase not configured',
        description: 'Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.',
        tone: 'error',
      });
      return;
    }

    setSubmitting(true);

    // Check username availability first
    const { data: existing } = await supabase
      .from('profiles')
      .select('id')
      .eq('username', values.username.toLowerCase())
      .maybeSingle();

    if (existing) {
      setSubmitting(false);
      toast({
        title: 'Username unavailable',
        description: 'Please choose a different username.',
        tone: 'error',
      });
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/onboarding`,
        data: {
          full_name: values.fullName.trim(),
          username: values.username.toLowerCase().trim(),
        },
      },
    });
    setSubmitting(false);

    if (error) {
      toast({ title: 'Registration failed', description: error.message, tone: 'error' });
      return;
    }

    if (data.session) {
      toast({ title: 'Account created!', description: 'Let us finish setting up your profile.', tone: 'success' });
      router.push('/onboarding');
      router.refresh();
    } else {
      toast({
        title: 'Verify your email',
        description: 'We sent a confirmation link to your inbox. Confirm your email to sign in.',
        tone: 'info',
      });
      router.push('/login');
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-black px-4 py-12">
      <div className="mb-8">
        <AdxLogo href="/" size="lg" showTagline />
      </div>

      <Card className="w-full max-w-md border-white/10 bg-brand-bg/90">
        <CardHeader>
          <CardTitle className="text-2xl">Join ADX Connect</CardTitle>
          <CardDescription>Create your global creator and community account.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
            <div className="space-y-1">
              <label className="text-xs font-medium text-brand-secondary" htmlFor="fullName">
                Full name
              </label>
              <div className="relative">
                <User className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input id="fullName" placeholder="Alex Johnson" className="pl-9" {...register('fullName')} />
              </div>
              {errors.fullName && <p className="text-xs text-red-400">{errors.fullName.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-brand-secondary" htmlFor="username">
                Username
              </label>
              <div className="relative">
                <AtSign className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input id="username" placeholder="alex_johnson" className="pl-9" {...register('username')} />
              </div>
              {errors.username && <p className="text-xs text-red-400">{errors.username.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-brand-secondary" htmlFor="email">
                Email address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input id="email" type="email" placeholder="alex@example.com" className="pl-9" {...register('email')} />
              </div>
              {errors.email && <p className="text-xs text-red-400">{errors.email.message}</p>}
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-brand-secondary" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input id="password" type="password" placeholder="Min 8 chars, 1 uppercase, 1 number" className="pl-9" {...register('password')} />
              </div>
              {errors.password && <p className="text-xs text-red-400">{errors.password.message}</p>}
            </div>

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Account
            </Button>
          </form>

          <p className="text-center text-xs text-brand-secondary">
            By signing up, you agree to our{' '}
            <Link href="/terms" className="text-brand-cyan hover:underline">Terms</Link> and{' '}
            <Link href="/privacy" className="text-brand-cyan hover:underline">Privacy Policy</Link>.
          </p>

          <p className="text-center text-xs text-brand-secondary">
            Already have an account?{' '}
            <Link href="/login" className="font-semibold text-brand-cyan hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

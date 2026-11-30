'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Mail, ArrowLeft } from 'lucide-react';
import { AdxLogo } from '@/components/brand/adx-logo';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { createClient } from '@/lib/supabase/client';
import { forgotPasswordSchema } from '@/schemas/auth';
import type { z } from 'zod';

type ForgotForm = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotForm>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: ForgotForm) => {
    const supabase = createClient();
    if (!supabase) {
      toast({ title: 'Supabase not configured', tone: 'error' });
      return;
    }

    setSubmitting(true);
    const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setSubmitting(false);

    if (error) {
      toast({ title: 'Could not send reset email', description: error.message, tone: 'error' });
      return;
    }

    setSent(true);
    toast({ title: 'Recovery email sent', description: 'Check your inbox for the reset link.', tone: 'success' });
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-brand-black px-4 py-12">
      <div className="mb-8">
        <AdxLogo href="/" size="lg" />
      </div>

      <Card className="w-full max-w-md border-white/10 bg-brand-bg/90">
        <CardHeader>
          <CardTitle className="text-2xl">Reset your password</CardTitle>
          <CardDescription>
            Enter the email linked to your ADX Connect account to receive a recovery link.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sent ? (
            <div className="rounded-xl border border-brand-green/40 bg-brand-green/10 p-4 text-sm text-emerald-200">
              Password recovery instructions have been sent. Open the link in your email to set a new password.
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-brand-secondary" htmlFor="email">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input id="email" type="email" placeholder="you@example.com" className="pl-9" {...register('email')} />
                </div>
                {errors.email && <p className="text-xs text-red-400">{errors.email.message}</p>}
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Send Reset Link
              </Button>
            </form>
          )}

          <Link href="/login" className="inline-flex items-center gap-1.5 text-xs text-brand-cyan hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

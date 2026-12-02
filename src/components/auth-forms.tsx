"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { Alert, Button, Field, Input, Spinner } from "@/components/ui";

function siteUrl() {
  return typeof window !== "undefined" ? window.location.origin : process.env.NEXT_PUBLIC_SITE_URL ?? "";
}

/** Only allow redirects to paths inside this app (prevents open-redirect attacks). */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

function NotConfigured() {
  return (
    <Alert tone="warning" title="Supabase is not configured">
      Add your Supabase URL and publishable key to <code>.env.local</code>. See the{" "}
      <Link href="/setup" className="underline">
        setup guide
      </Link>
      .
    </Alert>
  );
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState<string | null>(params.get("error"));
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    if (!email || !password) return setError("Enter your email and password.");
    setLoading(true);
    const { error } = await createClient().auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) return setError(error.message === "Invalid login credentials" ? "Incorrect email or password." : error.message);
    router.replace(safeNext(params.get("next")));
    router.refresh();
  }

  if (!isSupabaseConfigured()) return <NotConfigured />;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Alert tone="warning">{error}</Alert>}
      <Field label="Email" name="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" name="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Spinner /> : null} Sign in
      </Button>
      <div className="flex justify-between text-sm text-white/55">
        <Link href="/forgot-password" className="hover:text-white">
          Forgot password?
        </Link>
        <Link href="/signup" className="hover:text-white">
          Create account
        </Link>
      </div>
    </form>
  );
}

export function SignupForm() {
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const form = new FormData(e.currentTarget);
    const fullName = String(form.get("full_name") ?? "").trim().slice(0, 100);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (!fullName) return setError("Please enter your name.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Please enter a valid email address.");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== confirm) return setError("Passwords do not match.");
    setLoading(true);
    const { data, error } = await createClient().auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName }, emailRedirectTo: `${siteUrl()}/auth/confirm?next=/dashboard` },
    });
    setLoading(false);
    if (error) return setError(error.message);
    if (data.session) {
      // Email confirmation disabled in Supabase → already signed in
      router.replace("/dashboard");
      router.refresh();
      return;
    }
    setDone(true);
  }

  if (!isSupabaseConfigured()) return <NotConfigured />;
  if (done)
    return (
      <Alert title="Check your email">
        We sent a confirmation link to your inbox (if the address is valid). Open it to activate your account, then sign
        in.
      </Alert>
    );

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Alert tone="warning">{error}</Alert>}
      <Field label="Full name" name="full_name">
        <Input id="full_name" name="full_name" autoComplete="name" maxLength={100} required />
      </Field>
      <Field label="Email" name="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" name="password" hint="(min 8 characters)">
        <Input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required />
      </Field>
      <Field label="Confirm password" name="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Spinner /> : null} Create account
      </Button>
      <p className="text-center text-sm text-white/55">
        Already have an account?{" "}
        <Link href="/login" className="text-white underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Please enter a valid email address.");
    setLoading(true);
    const { error } = await createClient().auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl()}/auth/confirm?next=/reset-password`,
    });
    setLoading(false);
    if (error) return setError(error.message);
    setSent(true);
  }

  if (!isSupabaseConfigured()) return <NotConfigured />;
  if (sent)
    return (
      <Alert title="Request received">
        If an account exists for that email, Supabase will send a password-reset link. Delivery depends on your email
        provider.
      </Alert>
    );

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Alert tone="warning">{error}</Alert>}
      <Field label="Email" name="email">
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Spinner /> : null} Send reset link
      </Button>
      <p className="text-center text-sm text-white/55">
        <Link href="/login" className="hover:text-white">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password") ?? "");
    if (password.length < 8) return setError("Password must be at least 8 characters.");
    if (password !== String(form.get("confirm") ?? "")) return setError("Passwords do not match.");
    setLoading(true);
    const { error } = await createClient().auth.updateUser({ password });
    setLoading(false);
    if (error) return setError(error.message.includes("session") ? "Your reset link expired. Request a new one." : error.message);
    router.replace("/dashboard");
    router.refresh();
  }

  if (!isSupabaseConfigured()) return <NotConfigured />;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {error && <Alert tone="warning">{error}</Alert>}
      <Field label="New password" name="password" hint="(min 8 characters)">
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Confirm new password" name="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? <Spinner /> : null} Update password
      </Button>
    </form>
  );
}

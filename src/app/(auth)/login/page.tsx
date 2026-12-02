import { Suspense } from "react";
import { LoginForm } from "@/components/auth-forms";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Welcome back</h1>
      <p className="mb-8 mt-2 text-sm text-white/55">Sign in to your personal garage.</p>
      <Suspense fallback={<div className="skeleton h-64" />}>
        <LoginForm />
      </Suspense>
    </>
  );
}

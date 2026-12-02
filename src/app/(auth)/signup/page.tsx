import { SignupForm } from "@/components/auth-forms";

export const metadata = { title: "Create account" };

export default function SignupPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Create your account</h1>
      <p className="mb-8 mt-2 text-sm text-white/55">Your vehicles, reports and conversations stay private to you.</p>
      <SignupForm />
    </>
  );
}

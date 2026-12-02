import { ForgotPasswordForm } from "@/components/auth-forms";

export const metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Reset password</h1>
      <p className="mb-8 mt-2 text-sm text-white/55">We will email you a secure reset link.</p>
      <ForgotPasswordForm />
    </>
  );
}

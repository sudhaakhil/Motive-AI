import { ResetPasswordForm } from "@/components/auth-forms";

export const metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mb-8 mt-2 text-sm text-white/55">You opened this page from a reset link.</p>
      <ResetPasswordForm />
    </>
  );
}

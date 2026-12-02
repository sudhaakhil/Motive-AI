import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/env";
import { Alert, btn, Card } from "@/components/ui";

export const metadata = { title: "Setup" };

export default function SetupPage() {
  const ok = isSupabaseConfigured();
  return (
    <main className="mx-auto max-w-2xl px-5 py-16">
      <h1 className="text-3xl font-semibold tracking-tight">Finish setting up Motive AI</h1>
      <p className="mt-3 text-sm text-white/60">
        The app needs a Supabase project for sign-in and data storage. Follow these steps (full detail in README.md).
      </p>
      <div className="mt-6">
        {ok ? (
          <Alert title="Supabase keys detected">
            Supabase is configured. Make sure you ran all SQL migrations, then{" "}
            <Link href="/login" className="underline">
              sign in
            </Link>
            .
          </Alert>
        ) : (
          <Alert tone="warning" title="Supabase keys not found">
            NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are missing from .env.local.
          </Alert>
        )}
      </div>
      <Card className="mt-6 space-y-4 text-sm leading-6 text-white/75">
        <p>
          <strong className="text-white">1.</strong> Create a free project at supabase.com.
        </p>
        <p>
          <strong className="text-white">2.</strong> In the SQL Editor, run the files in <code>supabase/migrations</code>{" "}
          in order (0001 → 0004).
        </p>
        <p>
          <strong className="text-white">3.</strong> Copy <code>.env.example</code> to <code>.env.local</code> and fill
          in the Supabase URL and publishable key (Project Settings → API).
        </p>
        <p>
          <strong className="text-white">4.</strong> Add an AI key (Gemini, Anthropic or OpenAI) for the AI features.
        </p>
        <p>
          <strong className="text-white">5.</strong> Restart <code>npm run dev</code>.
        </p>
      </Card>
      <Link href="/" className={`${btn("secondary")} mt-8`}>
        Back to home
      </Link>
    </main>
  );
}

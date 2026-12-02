import { requireUser } from "@/lib/auth";
import { aiStatus } from "@/lib/ai/provider";
import { Badge, Card, PageHeader, SectionTitle } from "@/components/ui";
import { PasswordForm, ProfileForm } from "@/components/settings-forms";
import { SubmitButton } from "@/components/form-bits";
import { signOut } from "@/app/actions/auth";
import { changePassword, updateProfile } from "./actions";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, supabase } = await requireUser();
  const [{ data: profile }, { data: usage }] = await Promise.all([
    supabase.from("profiles").select("full_name, city").eq("id", user.id).maybeSingle(),
    supabase.from("ai_usage").select("count").eq("day", new Date().toISOString().slice(0, 10)).maybeSingle(),
  ]);
  const ai = aiStatus();
  const limit = Number(process.env.AI_DAILY_LIMIT ?? 40) || 40;
  const places = process.env.PLACES_PROVIDER === "google" && process.env.GOOGLE_PLACES_API_KEY ? "Google Places API" : "OpenStreetMap (Overpass)";

  return (
    <>
      <PageHeader eyebrow="User Settings" title="Settings" description={`Signed in as ${user.email}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionTitle>Profile</SectionTitle>
          <ProfileForm action={updateProfile} fullName={profile?.full_name ?? ""} city={profile?.city ?? ""} />
        </Card>
        <Card>
          <SectionTitle>Password</SectionTitle>
          <PasswordForm action={changePassword} />
        </Card>
        <Card>
          <SectionTitle>Services</SectionTitle>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-white/60">AI provider</dt>
              <dd className="flex items-center gap-2">
                {ai.provider} · {ai.model}
                <Badge tone={ai.configured ? "default" : "muted"}>{ai.configured ? "Configured" : "Not configured"}</Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-white/60">AI requests today</dt>
              <dd>
                {usage?.count ?? 0} / {limit}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-white/60">Repair-place data</dt>
              <dd>{places}</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-white/60">Email / push notifications</dt>
              <dd>
                <Badge tone="muted">Unavailable in this version</Badge>
              </dd>
            </div>
          </dl>
        </Card>
        <Card>
          <SectionTitle>Privacy & account</SectionTitle>
          <p className="text-sm leading-6 text-white/60">
            Your vehicles, reports, photos and conversations are private to your account (database Row Level Security and
            a private storage bucket). Deleting a vehicle permanently removes its records and photos.
          </p>
          <p className="mt-3 text-sm leading-6 text-white/60">
            Full account deletion is not self-service yet — it requires an administrator to remove the user in the
            Supabase dashboard (all data is deleted by cascade).
          </p>
          <form action={signOut} className="mt-5">
            <SubmitButton variant="secondary" pendingText="Signing out…">
              Sign out
            </SubmitButton>
          </form>
        </Card>
      </div>
    </>
  );
}

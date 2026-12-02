import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getVehiclesWithDefault } from "@/lib/data";
import { aiStatus } from "@/lib/ai/provider";
import { Alert, Badge, ButtonLink, Card, EmptyState, formatDate, PageHeader, SectionTitle } from "@/components/ui";
import { ImageAnalyzer } from "@/components/image-analyzer";

export const metadata = { title: "AI Damage Scanner" };

export default async function ScanPage({ searchParams }: PageProps<"/scan">) {
  const sp = await searchParams;
  const { user, supabase } = await requireUser();
  const { vehicles, defaultId } = await getVehiclesWithDefault(supabase, user.id);
  const preselect = typeof sp.vehicle === "string" && vehicles.some((v) => v.id === sp.vehicle) ? sp.vehicle : defaultId;
  const ai = aiStatus();

  const { data: recent } = await supabase
    .from("damage_inspections")
    .select("id, summary, saved, created_at, image_quality, vehicles(make, model)")
    .order("created_at", { ascending: false })
    .limit(8);

  return (
    <>
      <PageHeader
        eyebrow="AI Damage Scanner"
        title="Analyse visible damage"
        description="Upload or capture a photo of your car's exterior. The AI reports only what it can see — it cannot diagnose internal mechanical faults from a photo."
      />
      {!ai.configured && (
        <div className="mb-6">
          <Alert tone="warning" title="AI provider not configured">
            Add an AI key in .env.local (see README) to enable photo analysis.
          </Alert>
        </div>
      )}
      {vehicles.length === 0 ? (
        <EmptyState icon="car" title="Add a vehicle first" description="Inspections are saved to a vehicle's history." action={<ButtonLink href="/garage/new">Add vehicle</ButtonLink>} />
      ) : (
        <Card>
          <ImageAnalyzer
            endpoint="/api/scan"
            reportBase="/scan"
            vehicles={vehicles}
            defaultVehicleId={preselect}
            photoLabel="Exterior photo"
            noteLabel="What happened?"
            notePlaceholder="e.g. Minor parking scrape on the rear bumper yesterday"
            submitLabel="Analyse photo"
          />
        </Card>
      )}

      <section className="mt-10">
        <SectionTitle>Recent inspections</SectionTitle>
        {(recent ?? []).length === 0 ? (
          <p className="text-sm text-white/50">No inspections yet.</p>
        ) : (
          <ul className="divide-y divide-white/10 rounded-2xl border border-white/12">
            {(recent ?? []).map((r) => {
              const v = r.vehicles as unknown as { make: string; model: string } | null;
              return (
                <li key={r.id}>
                  <Link href={`/scan/${r.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-white/[0.03]">
                    <div className="min-w-0">
                      <p className="truncate text-sm">{r.summary}</p>
                      <p className="mt-1 text-xs text-white/45">
                        {v ? `${v.make} ${v.model} · ` : ""}
                        {formatDate(r.created_at)}
                      </p>
                    </div>
                    <Badge tone={r.saved ? "default" : "muted"}>{r.saved ? "Saved" : "Draft"}</Badge>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

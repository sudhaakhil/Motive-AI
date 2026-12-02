import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getVehiclesWithDefault } from "@/lib/data";
import { aiStatus } from "@/lib/ai/provider";
import { Alert, Badge, ButtonLink, Card, EmptyState, formatDate, PageHeader, SectionTitle } from "@/components/ui";
import { ImageAnalyzer } from "@/components/image-analyzer";

export const metadata = { title: "Warning-Light Analysis" };

export default async function WarningLightsPage() {
  const { user, supabase } = await requireUser();
  const { vehicles, defaultId } = await getVehiclesWithDefault(supabase, user.id);
  const ai = aiStatus();
  const { data: recent } = await supabase
    .from("diagnostic_reports")
    .select("id, title, urgency, saved, created_at")
    .eq("kind", "warning_light")
    .order("created_at", { ascending: false })
    .limit(8);

  return (
    <>
      <PageHeader
        eyebrow="Dashboard Warning Lights"
        title="What does this light mean?"
        description="Photograph your illuminated instrument cluster. Symbols differ between manufacturers, so always confirm with your owner's manual."
      />
      <div className="mb-6">
        <Alert tone="warning" title="If a RED warning light is on while driving">
          Red oil-pressure, engine-temperature, brake or charging lights can mean serious damage is happening. Pull over
          safely, switch off the engine and seek professional help. Do not open a hot radiator cap.
        </Alert>
      </div>
      {!ai.configured && (
        <div className="mb-6">
          <Alert tone="warning" title="AI provider not configured">
            Add an AI key in .env.local to enable warning-light analysis.
          </Alert>
        </div>
      )}
      {vehicles.length === 0 ? (
        <EmptyState icon="car" title="Add a vehicle first" action={<ButtonLink href="/garage/new">Add vehicle</ButtonLink>} />
      ) : (
        <Card>
          <ImageAnalyzer
            endpoint="/api/warning-light"
            reportBase="/warning-lights"
            vehicles={vehicles}
            defaultVehicleId={defaultId}
            photoLabel="Instrument cluster photo"
            noteLabel="When did it appear?"
            notePlaceholder="e.g. Came on after starting this morning, steady not flashing"
            submitLabel="Identify warning lights"
          />
        </Card>
      )}
      <section className="mt-10">
        <SectionTitle>Recent analyses</SectionTitle>
        {(recent ?? []).length === 0 ? (
          <p className="text-sm text-white/50">No analyses yet.</p>
        ) : (
          <ul className="divide-y divide-white/10 rounded-2xl border border-white/12">
            {(recent ?? []).map((r) => (
              <li key={r.id}>
                <Link href={`/warning-lights/${r.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-white/[0.03]">
                  <div className="min-w-0">
                    <p className="truncate text-sm">{r.title}</p>
                    <p className="mt-1 text-xs text-white/45">{formatDate(r.created_at)}</p>
                  </div>
                  <Badge tone={r.urgency === "critical" ? "solid" : "muted"}>{r.urgency ?? "unknown"}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/data";
import { signedUrl } from "@/lib/storage";
import { WarningReport } from "@/lib/ai/schemas";
import { labelOf, REPAIR_CATEGORIES } from "@/lib/constants";
import { Alert, Badge, ButtonLink, Card, formatDate, PageHeader, SectionTitle } from "@/components/ui";
import { SubmitButton } from "@/components/form-bits";
import { Icon } from "@/components/icons";
import { createCaseFromDiagnostic, discardDiagnostic, saveDiagnostic } from "../actions";

export const metadata = { title: "Warning-Light Report" };

const STOP_LABEL: Record<string, string> = {
  stop_now: "Stop driving when safe",
  soon: "Get it checked soon",
  caution: "Drive with caution",
  unknown: "Urgency unknown",
};

export default async function WarningReportPage({ params }: PageProps<"/warning-lights/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUser();
  const { data: row } = await supabase
    .from("diagnostic_reports")
    .select("*, vehicles(make, model, year)")
    .eq("id", id)
    .eq("kind", "warning_light")
    .maybeSingle();
  if (!row) notFound();
  const report = WarningReport.parse(row.report ?? {});
  const photo = await signedUrl(supabase, row.image_path);
  const v = row.vehicles as { make: string; model: string; year: number } | null;

  return (
    <>
      <Link href="/warning-lights" className="mb-4 inline-flex items-center gap-2 text-sm text-white/55 hover:text-white">
        <Icon name="back" className="h-4 w-4" /> Warning lights
      </Link>
      <PageHeader
        eyebrow="Warning-Light Report"
        title={v ? `${v.year} ${v.make} ${v.model}` : "Report"}
        description={`Generated ${formatDate(row.created_at)} by ${row.ai_provider ?? "AI"}. Preliminary guidance — not a replacement for your owner's manual or a mechanic.`}
        actions={row.saved ? <Badge tone="solid">Saved</Badge> : <Badge tone="muted">Draft</Badge>}
      />

      {report.overall_urgency === "critical" && (
        <div className="mb-6">
          <Alert tone="critical" title="Potentially critical — safety first">
            {report.safety_message || "Stop driving when it is safe to do so and contact a professional or roadside assistance."}
          </Alert>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4">
          <Card className="overflow-hidden p-0 md:p-0">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed private URL
              <img src={photo} alt="Instrument cluster" className="w-full object-contain" />
            ) : (
              <p className="p-6 text-sm text-white/50">Photo unavailable.</p>
            )}
          </Card>
          <Card className="space-y-3">
            {!row.saved && (
              <form action={saveDiagnostic}>
                <input type="hidden" name="id" value={row.id} />
                <SubmitButton className="w-full">Save to vehicle history</SubmitButton>
              </form>
            )}
            {report.indicators.length > 0 && (
              <form action={createCaseFromDiagnostic}>
                <input type="hidden" name="id" value={row.id} />
                <SubmitButton variant="secondary" className="w-full" pendingText="Creating…">
                  Track as repair case
                </SubmitButton>
              </form>
            )}
            {!row.saved && (
              <form action={discardDiagnostic}>
                <input type="hidden" name="id" value={row.id} />
                <SubmitButton variant="ghost" className="w-full" pendingText="Discarding…">
                  Discard
                </SubmitButton>
              </form>
            )}
            <ButtonLink href={`/repair-finder?category=${report.repair_category}`} variant="secondary" className="w-full">
              <Icon name="map" className="h-4 w-4" /> Find {labelOf(REPAIR_CATEGORIES, report.repair_category).toLowerCase()}
            </ButtonLink>
          </Card>
        </div>

        <div className="space-y-4">
          {report.retake_advice && (
            <Alert tone="warning" title="Photo could be clearer">
              {report.retake_advice}
            </Alert>
          )}
          {report.overall_urgency !== "critical" && report.safety_message && <Alert tone="warning">{report.safety_message}</Alert>}
          {report.indicators.length === 0 && <p className="text-sm text-white/55">No indicators could be identified.</p>}
          {report.indicators.map((ind, i) => (
            <Card key={i}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-medium">{ind.name}</h3>
                  <p className="text-xs text-white/45">Colour observed: {ind.color_observed}</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={ind.stop_driving === "stop_now" ? "solid" : "default"}>{STOP_LABEL[ind.stop_driving]}</Badge>
                  <Badge tone="muted">ID confidence: {ind.identification_confidence}</Badge>
                </div>
              </div>
              {ind.identification_confidence === "low" && (
                <p className="mt-3 text-xs text-white/60">
                  Identification is uncertain — compare the symbol with your owner&apos;s manual.
                </p>
              )}
              <div className="mt-4 space-y-3 text-sm">
                <p className="text-white/85">{ind.general_meaning}</p>
                {ind.common_causes.length > 0 && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-white/40">Common possible causes</p>
                    <ul className="mt-1 list-disc pl-5 text-white/75">
                      {ind.common_causes.map((c, j) => (
                        <li key={j}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {ind.next_steps.length > 0 && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-white/40">Recommended next steps</p>
                    <ul className="mt-1 list-disc pl-5 text-white/75">
                      {ind.next_steps.map((c, j) => (
                        <li key={j}>{c}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {ind.model_specific_note && <p className="text-xs text-white/55">Model note: {ind.model_specific_note}</p>}
              </div>
            </Card>
          ))}
          <Card>
            <SectionTitle>Verify for your model</SectionTitle>
            <p className="text-sm text-white/65">{report.verify_with_manual_note}</p>
          </Card>
        </div>
      </div>
    </>
  );
}

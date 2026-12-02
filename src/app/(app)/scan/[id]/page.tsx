import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/data";
import { signedUrl } from "@/lib/storage";
import { DamageReport } from "@/lib/ai/schemas";
import { labelOf, REPAIR_CATEGORIES } from "@/lib/constants";
import { Alert, Badge, ButtonLink, Card, formatDate, PageHeader, SectionTitle } from "@/components/ui";
import { SubmitButton } from "@/components/form-bits";
import { Icon } from "@/components/icons";
import { createCaseFromInspection, discardInspection, saveInspection } from "../actions";

export const metadata = { title: "AI Inspection Report" };

export default async function InspectionReportPage({ params }: PageProps<"/scan/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUser();
  const { data: row } = await supabase
    .from("damage_inspections")
    .select("*, vehicles(id, make, model, year)")
    .eq("id", id)
    .maybeSingle();
  if (!row) notFound();

  const report = DamageReport.parse(row.report);
  const photo = await signedUrl(supabase, row.image_path);
  const vehicle = row.vehicles as { id: string; make: string; model: string; year: number } | null;
  const categories = [...new Set(report.findings.map((f) => f.repair_category))];
  const unusable = !report.is_vehicle_photo || report.image_quality === "poor";

  return (
    <>
      <Link href="/scan" className="mb-4 inline-flex items-center gap-2 text-sm text-white/55 hover:text-white">
        <Icon name="back" className="h-4 w-4" /> Scanner
      </Link>
      <PageHeader
        eyebrow="AI Inspection Report"
        title={vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : "Inspection"}
        description={`Generated ${formatDate(row.created_at)} by ${row.ai_provider ?? "AI"} (${row.ai_model ?? "model"}). Preliminary — not a professional assessment.`}
        actions={row.saved ? <Badge tone="solid">Saved to history</Badge> : <Badge tone="muted">Draft</Badge>}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4">
          <Card className="overflow-hidden p-0 md:p-0">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed private URL
              <img src={photo} alt="Inspected vehicle photo" className="w-full object-contain" />
            ) : (
              <p className="p-6 text-sm text-white/50">Photo unavailable.</p>
            )}
          </Card>
          <Card className="space-y-3">
            {!row.saved && (
              <form action={saveInspection}>
                <input type="hidden" name="id" value={row.id} />
                <SubmitButton className="w-full">Save to vehicle history</SubmitButton>
              </form>
            )}
            {!unusable && report.findings.length > 0 && (
              <form action={createCaseFromInspection}>
                <input type="hidden" name="id" value={row.id} />
                <SubmitButton variant="secondary" className="w-full" pendingText="Creating…">
                  Track as repair case
                </SubmitButton>
              </form>
            )}
            {!row.saved && (
              <form action={discardInspection}>
                <input type="hidden" name="id" value={row.id} />
                <SubmitButton variant="ghost" className="w-full" pendingText="Discarding…">
                  Discard report & photo
                </SubmitButton>
              </form>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {unusable && (
            <Alert tone="warning" title={report.is_vehicle_photo ? "Photo quality too low" : "This does not look like a vehicle photo"}>
              {report.retake_advice ?? "Please retake the photo in good light, closer to the damaged area."}{" "}
              <Link href="/scan" className="underline">
                Try again
              </Link>
            </Alert>
          )}

          <Card>
            <SectionTitle>Summary</SectionTitle>
            <p className="text-sm leading-6 text-white/80">{report.summary}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Badge tone="muted">Image quality: {report.image_quality}</Badge>
              <Badge tone={report.professional_inspection_recommended ? "solid" : "default"}>
                {report.professional_inspection_recommended ? "Professional inspection recommended" : "Professional inspection optional"}
              </Badge>
            </div>
            {report.professional_inspection_reason && (
              <p className="mt-3 text-sm text-white/60">{report.professional_inspection_reason}</p>
            )}
          </Card>

          <section>
            <SectionTitle>Findings ({report.findings.length})</SectionTitle>
            {report.findings.length === 0 ? (
              <p className="text-sm text-white/50">No visible damage was reported.</p>
            ) : (
              <div className="space-y-3">
                {report.findings.map((f, i) => (
                  <Card key={i}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="font-medium">{f.area}</h3>
                      <div className="flex flex-wrap gap-1.5">
                        <Badge tone={f.severity === "safety_relevant" ? "solid" : "default"}>{f.severity.replace("_", " ")}</Badge>
                        <Badge tone="muted">Confidence: {f.confidence}</Badge>
                      </div>
                    </div>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div>
                        <dt className="text-xs uppercase tracking-wider text-white/40">Visible observation</dt>
                        <dd className="text-white/85">{f.observation}</dd>
                      </div>
                      <div>
                        <dt className="text-xs uppercase tracking-wider text-white/40">Possible damage category</dt>
                        <dd>{f.damage_category.replace(/_/g, " ")}</dd>
                      </div>
                      {f.speculation && (
                        <div>
                          <dt className="text-xs uppercase tracking-wider text-white/40">Unverified possibilities (speculation)</dt>
                          <dd className="italic text-white/60">{f.speculation}</dd>
                        </div>
                      )}
                      <div>
                        <dt className="text-xs uppercase tracking-wider text-white/40">Recommended next inspection</dt>
                        <dd className="text-white/85">{f.recommended_inspection}</dd>
                      </div>
                      <div>
                        <dt className="text-xs uppercase tracking-wider text-white/40">Relevant repair category</dt>
                        <dd>{labelOf(REPAIR_CATEGORIES, f.repair_category)}</dd>
                      </div>
                    </dl>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {report.safety_precautions.length > 0 && (
            <Card>
              <SectionTitle>Safety precautions</SectionTitle>
              <ul className="list-disc space-y-1 pl-5 text-sm text-white/80">
                {report.safety_precautions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </Card>
          )}

          {categories.length > 0 && (
            <Card>
              <SectionTitle>Find matching repair services</SectionTitle>
              <div className="flex flex-wrap gap-2">
                {categories.map((c) => (
                  <ButtonLink key={c} href={`/repair-finder?category=${c}`} variant="secondary" size="sm">
                    <Icon name="map" className="h-4 w-4" /> {labelOf(REPAIR_CATEGORIES, c)}
                  </ButtonLink>
                ))}
              </div>
              <p className="mt-3 text-xs text-white/45">
                Nearby listings show what a provider lists publicly; they do not confirm a shop can repair your car.
              </p>
            </Card>
          )}

          <Card>
            <SectionTitle>Limitations</SectionTitle>
            <ul className="list-disc space-y-1 pl-5 text-sm text-white/60">
              <li>An exterior photo cannot reveal internal, structural or mechanical damage.</li>
              <li>No repair prices are estimated — get a written quote from a workshop.</li>
              {report.limitations.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

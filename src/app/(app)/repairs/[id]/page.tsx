import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getVehicle, isUuid } from "@/lib/data";
import { signedUrl, signedUrls } from "@/lib/storage";
import { labelOf, REPAIR_CATEGORIES, REPAIR_STATUSES } from "@/lib/constants";
import { VerificationResult } from "@/lib/ai/schemas";
import type { RepairCase } from "@/lib/types";
import { Alert, Badge, ButtonLink, Card, formatDate, PageHeader, SectionTitle } from "@/components/ui";
import { AiCompareButton, VerificationForm } from "@/components/repair-forms";
import { ConfirmSubmit, SubmitButton } from "@/components/form-bits";
import { Icon } from "@/components/icons";
import { deleteRepairCase, setRepairStatus, submitVerification } from "../actions";

export const metadata = { title: "Repair Case" };

const COMPARE_LABEL: Record<string, string> = {
  no: "Original visible damage is not visible in the after photos",
  yes: "Original visible damage still appears in the after photos",
  partially: "Original visible damage appears partially repaired",
  cannot_determine: "The photos could not be reliably compared",
};

export default async function RepairCasePage({ params }: PageProps<"/repairs/[id]">) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUser();
  const { data } = await supabase.from("repair_cases").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const repair = data as RepairCase;
  const vehicle = await getVehicle(supabase, repair.vehicle_id);

  // Original evidence
  let beforePath: string | null = null;
  let sourceLink: string | null = null;
  let sourceSummary: string | null = null;
  if (repair.source_type === "damage_inspection" && repair.source_id) {
    const { data: insp } = await supabase.from("damage_inspections").select("image_path, summary").eq("id", repair.source_id).maybeSingle();
    beforePath = insp?.image_path ?? null;
    sourceSummary = insp?.summary ?? null;
    sourceLink = `/scan/${repair.source_id}`;
  } else if (repair.source_type === "diagnostic_report" && repair.source_id) {
    const { data: d } = await supabase.from("diagnostic_reports").select("image_path, title").eq("id", repair.source_id).maybeSingle();
    beforePath = d?.image_path ?? null;
    sourceSummary = d?.title ?? null;
    sourceLink = `/warning-lights/${repair.source_id}`;
  }
  const [beforeUrl, afterUrls] = await Promise.all([signedUrl(supabase, beforePath), signedUrls(supabase, repair.after_image_paths ?? [])]);
  const ai = repair.verification_ai ? VerificationResult.safeParse(repair.verification_ai) : null;
  const aiMeta = repair.verification_ai as { provider?: string; at?: string } | null;

  const compareDisabled =
    repair.source_type !== "damage_inspection"
      ? "AI photo comparison is available for cases created from a damage inspection."
      : !repair.after_image_paths?.length
        ? "Upload after-repair photos (below) and save to enable comparison."
        : null;

  return (
    <>
      <Link href="/repairs" className="mb-4 inline-flex items-center gap-2 text-sm text-white/55 hover:text-white">
        <Icon name="back" className="h-4 w-4" /> Repair cases
      </Link>
      <PageHeader
        eyebrow={vehicle ? `${vehicle.year} ${vehicle.make} ${vehicle.model}` : "Repair case"}
        title={repair.title}
        description={`Opened ${formatDate(repair.created_at)}${repair.verified_at ? ` · last verified ${formatDate(repair.verified_at)}` : ""}`}
        actions={<Badge tone={repair.status === "unresolved" ? "solid" : "default"}>{labelOf(REPAIR_STATUSES, repair.status)}</Badge>}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Card>
            <SectionTitle>1 · Original problem</SectionTitle>
            {repair.description && <p className="whitespace-pre-wrap text-sm text-white/80">{repair.description}</p>}
            {sourceSummary && <p className="mt-3 text-sm text-white/60">Source report: {sourceSummary}</p>}
            {sourceLink && (
              <Link href={sourceLink} className="mt-2 inline-block text-sm underline-offset-4 hover:underline">
                Open original report →
              </Link>
            )}
            {beforeUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- signed private URL
              <img src={beforeUrl} alt="Before repair" className="mt-4 w-full rounded-xl border border-white/10 object-contain" />
            )}
            {repair.repair_category && (
              <div className="mt-4">
                <ButtonLink href={`/repair-finder?category=${repair.repair_category}`} variant="secondary" size="sm">
                  <Icon name="map" className="h-4 w-4" /> Find {labelOf(REPAIR_CATEGORIES, repair.repair_category).toLowerCase()}
                </ButtonLink>
              </div>
            )}
          </Card>

          {(repair.status === "open" || repair.status === "in_repair") && (
            <Card>
              <SectionTitle>Status</SectionTitle>
              <form action={setRepairStatus} className="flex gap-2">
                <input type="hidden" name="id" value={repair.id} />
                <input type="hidden" name="status" value={repair.status === "open" ? "in_repair" : "open"} />
                <SubmitButton variant="secondary">{repair.status === "open" ? "Mark as in repair" : "Move back to open"}</SubmitButton>
              </form>
            </Card>
          )}

          <Card>
            <SectionTitle>3 · Before / after comparison</SectionTitle>
            {Object.keys(afterUrls).length > 0 && (
              <div className="mb-4 grid grid-cols-3 gap-2">
                {(repair.after_image_paths ?? []).map((p) =>
                  afterUrls[p] ? (
                    // eslint-disable-next-line @next/next/no-img-element -- signed private URL
                    <img key={p} src={afterUrls[p]} alt="After repair" className="aspect-square w-full rounded-lg border border-white/10 object-cover" />
                  ) : null
                )}
              </div>
            )}
            <AiCompareButton repairId={repair.id} disabledReason={compareDisabled} />
            {ai?.success && (
              <div className="mt-4 space-y-2 text-sm">
                <p className="font-medium">{COMPARE_LABEL[ai.data.before_issue_visible_in_after]}</p>
                <p className="text-white/70">{ai.data.visible_comparison}</p>
                {ai.data.notes.length > 0 && (
                  <ul className="list-disc pl-5 text-white/60">
                    {ai.data.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                )}
                <p className="text-xs text-white/45">
                  {aiMeta?.provider ? `By ${aiMeta.provider}` : ""}
                  {aiMeta?.at ? ` · ${formatDate(aiMeta.at)}` : ""}. Advisory only.
                </p>
              </div>
            )}
            <div className="mt-4">
              <Alert>
                Photos can only show visible, exterior changes. They cannot prove that a mechanical, electrical or internal
                problem is fixed — only your experience driving the car (and a mechanic&apos;s test) can.
              </Alert>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <SectionTitle>2 · Record the repair & verify</SectionTitle>
            <VerificationForm action={submitVerification.bind(null, repair.id)} repair={repair} />
          </Card>
          <Card>
            <SectionTitle>Delete</SectionTitle>
            <form action={deleteRepairCase}>
              <input type="hidden" name="id" value={repair.id} />
              <ConfirmSubmit label="Delete case" title="Delete this repair case?" description="The case and its after-repair photos will be permanently deleted. The original report is kept." />
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}

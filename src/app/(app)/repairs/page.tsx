import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getVehiclesWithDefault } from "@/lib/data";
import { labelOf, REPAIR_CATEGORIES, REPAIR_STATUSES } from "@/lib/constants";
import type { RepairCase } from "@/lib/types";
import { Badge, ButtonLink, Card, EmptyState, formatDate, PageHeader, SectionTitle } from "@/components/ui";
import { NewRepairCaseForm } from "@/components/repair-forms";
import { createRepairCase } from "./actions";

export const metadata = { title: "Repair Cases" };

export default async function RepairsPage() {
  const { user, supabase } = await requireUser();
  const { vehicles, defaultId } = await getVehiclesWithDefault(supabase, user.id);
  const { data } = await supabase.from("repair_cases").select("*").order("created_at", { ascending: false }).limit(200);
  const cases = (data ?? []) as RepairCase[];
  const byVehicle = new Map(vehicles.map((v) => [v.id, v]));
  const open = cases.filter((c) => c.status !== "resolved");
  const closed = cases.filter((c) => c.status === "resolved");

  const list = (items: RepairCase[]) => (
    <ul className="space-y-2">
      {items.map((c) => {
        const v = byVehicle.get(c.vehicle_id);
        return (
          <li key={c.id}>
            <Link href={`/repairs/${c.id}`} className="block rounded-2xl border border-white/12 p-4 transition-colors hover:border-white/40">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-medium">{c.title}</p>
                  <p className="mt-1 text-xs text-white/45">
                    {v ? `${v.make} ${v.model} · ` : ""}
                    {formatDate(c.created_at)}
                    {c.repair_category ? ` · ${labelOf(REPAIR_CATEGORIES, c.repair_category)}` : ""}
                  </p>
                </div>
                <Badge tone={c.status === "resolved" ? "muted" : c.status === "unresolved" ? "solid" : "default"}>
                  {labelOf(REPAIR_STATUSES, c.status)}
                </Badge>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <PageHeader
        eyebrow="Repair Verification"
        title="Repair cases"
        description="Track an issue from first report to verified repair. A case is only marked resolved when you confirm the symptom is gone."
      />
      {vehicles.length === 0 ? (
        <EmptyState icon="car" title="Add a vehicle first" action={<ButtonLink href="/garage/new">Add vehicle</ButtonLink>} />
      ) : (
        <div className="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
          <div className="space-y-8">
            <section>
              <SectionTitle>Open & unverified ({open.length})</SectionTitle>
              {open.length === 0 ? <p className="text-sm text-white/50">No open issues.</p> : list(open)}
            </section>
            <section>
              <SectionTitle>Resolved ({closed.length})</SectionTitle>
              {closed.length === 0 ? <p className="text-sm text-white/50">No resolved cases yet.</p> : list(closed)}
            </section>
          </div>
          <section>
            <SectionTitle>Report a new issue</SectionTitle>
            <Card>
              <NewRepairCaseForm action={createRepairCase} vehicles={vehicles} defaultVehicleId={defaultId} />
            </Card>
          </section>
        </div>
      )}
    </>
  );
}

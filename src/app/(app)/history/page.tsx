import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getVehicles } from "@/lib/data";
import { labelOf, REPAIR_STATUSES, SERVICE_TYPES } from "@/lib/constants";
import { Badge, btn, Card, EmptyState, formatDate, formatKm, formatMoney, Input, PageHeader, Select } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata = { title: "Vehicle Health History" };

type Item = {
  id: string;
  date: string;
  type: "inspection" | "warning" | "service" | "repair" | "odometer";
  title: string;
  detail: string;
  vehicleId: string;
  href?: string;
  badge?: string;
  resolved?: boolean;
};

const TYPE_LABEL: Record<Item["type"], string> = {
  inspection: "AI inspection",
  warning: "Warning light",
  service: "Workshop visit",
  repair: "Issue / repair",
  odometer: "Odometer",
};
const TYPE_ICON: Record<Item["type"], string> = {
  inspection: "scan",
  warning: "alert",
  service: "receipt",
  repair: "wrench",
  odometer: "gauge",
};

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const vehicleFilter = str("vehicle");
  const typeFilter = str("type");
  const statusFilter = str("status");
  const q = str("q").trim().toLowerCase().slice(0, 100);

  const { supabase } = await requireUser();
  const vehicles = await getVehicles(supabase);
  const vf = vehicles.some((v) => v.id === vehicleFilter) ? vehicleFilter : "";
  // Optionally narrow any query to one vehicle
  const scope = <Q,>(query: Q): Q =>
    vf ? (query as unknown as { eq: (col: string, val: string) => Q }).eq("vehicle_id", vf) : query;

  const [insp, diag, svc, rep, odo] = await Promise.all([
    scope(supabase.from("damage_inspections").select("id, vehicle_id, created_at, summary, professional_inspection_recommended").eq("saved", true)).limit(200),
    scope(supabase.from("diagnostic_reports").select("id, vehicle_id, created_at, title, urgency, kind").eq("saved", true)).limit(200),
    scope(supabase.from("service_records").select("id, vehicle_id, service_date, service_type, items, cost, currency, workshop_name, odometer_km")).limit(300),
    scope(supabase.from("repair_cases").select("id, vehicle_id, created_at, title, status, description, mechanic_work")).limit(300),
    scope(supabase.from("odometer_logs").select("id, vehicle_id, recorded_at, reading_km, source")).limit(300),
  ]);

  let items: Item[] = [
    ...(insp.data ?? []).map((r) => ({
      id: r.id,
      date: r.created_at,
      type: "inspection" as const,
      title: "Exterior damage inspection",
      detail: r.summary ?? "",
      vehicleId: r.vehicle_id,
      href: `/scan/${r.id}`,
      badge: r.professional_inspection_recommended ? "Inspection advised" : undefined,
    })),
    ...(diag.data ?? []).map((r) => ({
      id: r.id,
      date: r.created_at,
      type: "warning" as const,
      title: r.title,
      detail: `Urgency: ${r.urgency ?? "unknown"}`,
      vehicleId: r.vehicle_id,
      href: r.kind === "warning_light" ? `/warning-lights/${r.id}` : undefined,
      badge: r.urgency === "critical" ? "Critical" : undefined,
    })),
    ...(svc.data ?? []).map((r) => ({
      id: r.id,
      date: r.service_date,
      type: "service" as const,
      title: labelOf(SERVICE_TYPES, r.service_type) + (r.workshop_name ? ` — ${r.workshop_name}` : ""),
      detail: [r.items?.join(", "), r.odometer_km != null ? formatKm(r.odometer_km) : null, r.cost != null ? formatMoney(r.cost, r.currency) : null]
        .filter(Boolean)
        .join(" · "),
      vehicleId: r.vehicle_id,
      href: `/service-history?vehicle=${r.vehicle_id}`,
    })),
    ...(rep.data ?? []).map((r) => ({
      id: r.id,
      date: r.created_at,
      type: "repair" as const,
      title: r.title,
      detail: r.mechanic_work ? `Repair: ${r.mechanic_work}` : (r.description ?? ""),
      vehicleId: r.vehicle_id,
      href: `/repairs/${r.id}`,
      badge: labelOf(REPAIR_STATUSES, r.status),
      resolved: r.status === "resolved",
    })),
    ...(odo.data ?? []).map((r) => ({
      id: r.id,
      date: r.recorded_at,
      type: "odometer" as const,
      title: `Odometer: ${formatKm(r.reading_km)}`,
      detail: r.source === "service_record" ? "Recorded with a service" : r.source === "vehicle_created" ? "Vehicle added" : "Manual update",
      vehicleId: r.vehicle_id,
    })),
  ];

  if (typeFilter) items = items.filter((i) => i.type === typeFilter);
  if (statusFilter === "resolved") items = items.filter((i) => i.type === "repair" && i.resolved);
  if (statusFilter === "unresolved") items = items.filter((i) => i.type === "repair" && !i.resolved);
  if (q) items = items.filter((i) => `${i.title} ${i.detail}`.toLowerCase().includes(q));
  items.sort((a, b) => b.date.localeCompare(a.date));

  const vName = new Map(vehicles.map((v) => [v.id, v.nickname ?? `${v.make} ${v.model}`]));

  return (
    <>
      <PageHeader
        eyebrow="Personal Vehicle Health History"
        title="Timeline"
        description="Every inspection, complaint, workshop visit, maintenance record and odometer update in one place."
      />
      <form method="get" className="mb-6 grid gap-3 rounded-2xl border border-white/12 p-4 md:grid-cols-[1fr_1fr_1fr_1.4fr_auto] md:items-end">
        <div>
          <label htmlFor="vehicle" className="mb-1.5 block text-sm text-white/80">Vehicle</label>
          <Select id="vehicle" name="vehicle" defaultValue={vf}>
            <option value="">All vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>{vName.get(v.id)}</option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="type" className="mb-1.5 block text-sm text-white/80">Type</label>
          <Select id="type" name="type" defaultValue={typeFilter}>
            <option value="">All types</option>
            {Object.entries(TYPE_LABEL).map(([k, l]) => (
              <option key={k} value={k}>{l}</option>
            ))}
          </Select>
        </div>
        <div>
          <label htmlFor="status" className="mb-1.5 block text-sm text-white/80">Issue status</label>
          <Select id="status" name="status" defaultValue={statusFilter}>
            <option value="">Any</option>
            <option value="unresolved">Unresolved issues</option>
            <option value="resolved">Resolved issues</option>
          </Select>
        </div>
        <div>
          <label htmlFor="q" className="mb-1.5 block text-sm text-white/80">Search</label>
          <Input id="q" name="q" defaultValue={q} placeholder="e.g. brake, bumper, oil" maxLength={100} />
        </div>
        <div className="flex gap-2">
          <button type="submit" className={btn("primary")}>Apply</button>
          <Link href="/history" className={btn("ghost")}>Reset</Link>
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState icon="timeline" title="Nothing to show" description="Save inspections, add service records or create repair cases to build your timeline." />
      ) : (
        <ol className="relative space-y-3 border-l border-white/15 pl-6">
          {items.map((i) => {
            const body = (
              <Card className="transition-colors hover:border-white/35">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs text-white/45">
                      {formatDate(i.date)} · {TYPE_LABEL[i.type]} · {vName.get(i.vehicleId) ?? "Vehicle"}
                    </p>
                    <h3 className="mt-1 font-medium">{i.title}</h3>
                  </div>
                  {i.badge && <Badge tone={i.badge === "Critical" ? "solid" : "default"}>{i.badge}</Badge>}
                </div>
                {i.detail && <p className="mt-2 line-clamp-2 text-sm text-white/60">{i.detail}</p>}
              </Card>
            );
            return (
              <li key={`${i.type}-${i.id}`} className="relative">
                <span className="absolute -left-[37px] top-5 flex h-6 w-6 items-center justify-center rounded-full border border-white/30 bg-black">
                  <Icon name={TYPE_ICON[i.type]} className="h-3.5 w-3.5" />
                </span>
                {i.href ? <Link href={i.href} className="block">{body}</Link> : body}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

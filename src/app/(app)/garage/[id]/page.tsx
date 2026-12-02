import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getActiveVehicleId, getVehicle } from "@/lib/data";
import { signedUrl } from "@/lib/storage";
import { computeDue, todayIso } from "@/lib/maintenance";
import { FUEL_TYPES, labelOf, MAINTENANCE_ITEMS, REPAIR_STATUSES, TRANSMISSIONS } from "@/lib/constants";
import type { MaintenanceSchedule, RepairCase } from "@/lib/types";
import { Badge, ButtonLink, Card, formatDate, formatKm, Input, PageHeader, SectionTitle } from "@/components/ui";
import { ConfirmSubmit, SubmitButton } from "@/components/form-bits";
import { Icon } from "@/components/icons";
import { deleteVehicle, logOdometer, setActiveVehicle } from "../actions";

export const metadata = { title: "Vehicle details" };

export default async function VehicleDetailsPage({ params }: PageProps<"/garage/[id]">) {
  const { id } = await params;
  const { user, supabase } = await requireUser();
  const vehicle = await getVehicle(supabase, id);
  if (!vehicle) notFound();

  const [activeId, photo, schedules, cases, odo, counts] = await Promise.all([
    getActiveVehicleId(supabase, user.id),
    signedUrl(supabase, vehicle.image_path),
    supabase.from("maintenance_schedules").select("*").eq("vehicle_id", id).eq("active", true),
    supabase
      .from("repair_cases")
      .select("id, title, status, created_at")
      .eq("vehicle_id", id)
      .neq("status", "resolved")
      .order("created_at", { ascending: false })
      .limit(5),
    supabase.from("odometer_logs").select("reading_km, recorded_at, source").eq("vehicle_id", id).order("recorded_at", { ascending: false }).limit(5),
    Promise.all([
      supabase.from("damage_inspections").select("id", { count: "exact", head: true }).eq("vehicle_id", id).eq("saved", true),
      supabase.from("service_records").select("id", { count: "exact", head: true }).eq("vehicle_id", id),
      supabase.from("ai_conversations").select("id", { count: "exact", head: true }).eq("vehicle_id", id),
    ]),
  ]);

  const today = todayIso();
  const due = ((schedules.data ?? []) as MaintenanceSchedule[])
    .map((s) => ({ s, d: computeDue(s, vehicle.odometer_km, today) }))
    .filter((x) => x.d.status === "overdue" || x.d.status === "upcoming");
  const isActive = activeId === vehicle.id;

  const specs: [string, string][] = [
    ["Brand", vehicle.make],
    ["Model", vehicle.model + (vehicle.is_custom_model ? " (custom)" : "")],
    ["Variant", vehicle.variant ?? "—"],
    ["Year", String(vehicle.year)],
    ["Fuel", labelOf(FUEL_TYPES, vehicle.fuel_type)],
    ["Transmission", labelOf(TRANSMISSIONS, vehicle.transmission)],
    ["Odometer", formatKm(vehicle.odometer_km)],
    ["Registration", vehicle.registration ?? "—"],
    ["Purchased", formatDate(vehicle.purchase_date)],
    ["Last service", formatDate(vehicle.last_service_date)],
  ];

  return (
    <>
      <Link href="/garage" className="mb-4 inline-flex items-center gap-2 text-sm text-white/55 hover:text-white">
        <Icon name="back" className="h-4 w-4" /> Garage
      </Link>
      <PageHeader
        eyebrow={vehicle.nickname ?? "Vehicle"}
        title={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
        actions={
          <>
            {isActive ? (
              <Badge tone="solid">Active vehicle</Badge>
            ) : (
              <form action={setActiveVehicle}>
                <input type="hidden" name="id" value={vehicle.id} />
                <SubmitButton variant="secondary">Set as active</SubmitButton>
              </form>
            )}
            <ButtonLink href={`/garage/${vehicle.id}/edit`} variant="secondary">
              <Icon name="edit" className="h-4 w-4" /> Edit
            </ButtonLink>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="overflow-hidden p-0 md:p-0">
          <div className="flex aspect-[16/9] items-center justify-center bg-white/[0.03]">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- signed private URL
              <img src={photo} alt="Vehicle" className="h-full w-full object-cover grayscale" />
            ) : (
              <Icon name="car" className="h-16 w-16 text-white/20" />
            )}
          </div>
          <dl className="grid grid-cols-2 gap-px bg-white/10">
            {specs.map(([k, v]) => (
              <div key={k} className="bg-black p-4">
                <dt className="text-[11px] uppercase tracking-wider text-white/40">{k}</dt>
                <dd className="mt-1 text-sm">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <div className="space-y-6">
          <Card>
            <SectionTitle>Quick actions</SectionTitle>
            <div className="grid grid-cols-2 gap-2">
              <ButtonLink href={`/scan?vehicle=${vehicle.id}`} variant="secondary" size="sm">
                <Icon name="scan" className="h-4 w-4" /> Scan damage
              </ButtonLink>
              <ButtonLink href={`/assistant?vehicle=${vehicle.id}`} variant="secondary" size="sm">
                <Icon name="chat" className="h-4 w-4" /> Ask AI
              </ButtonLink>
              <ButtonLink href={`/service-history?vehicle=${vehicle.id}`} variant="secondary" size="sm">
                <Icon name="receipt" className="h-4 w-4" /> Services
              </ButtonLink>
              <ButtonLink href={`/history?vehicle=${vehicle.id}`} variant="secondary" size="sm">
                <Icon name="timeline" className="h-4 w-4" /> Timeline
              </ButtonLink>
            </div>
            <p className="mt-4 text-xs text-white/45">
              {counts[0].count ?? 0} saved inspections · {counts[1].count ?? 0} service records · {counts[2].count ?? 0} AI
              conversations
            </p>
          </Card>

          <Card>
            <SectionTitle>Update odometer</SectionTitle>
            <form action={logOdometer} className="flex gap-2">
              <input type="hidden" name="id" value={vehicle.id} />
              <label htmlFor="reading_km" className="sr-only">
                Current odometer in km
              </label>
              <Input id="reading_km" name="reading_km" type="number" inputMode="numeric" min={0} max={2000000} defaultValue={vehicle.odometer_km} required />
              <SubmitButton variant="secondary">Save</SubmitButton>
            </form>
            {(odo.data ?? []).length > 0 && (
              <ul className="mt-4 space-y-1 text-xs text-white/50">
                {(odo.data ?? []).map((o, i) => (
                  <li key={i}>
                    {formatDate(o.recorded_at)} — {formatKm(o.reading_km)}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionTitle action={<Link href="/maintenance" className="text-xs text-white/55 hover:text-white">Manage</Link>}>
              Maintenance due
            </SectionTitle>
            {due.length === 0 ? (
              <p className="text-sm text-white/50">Nothing upcoming based on your configured intervals.</p>
            ) : (
              <ul className="space-y-2">
                {due.map(({ s, d }) => (
                  <li key={s.id} className="flex items-center justify-between gap-2 text-sm">
                    <span>{s.label || labelOf(MAINTENANCE_ITEMS, s.item)}</span>
                    <Badge tone={d.status === "overdue" ? "solid" : "default"}>{d.status}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionTitle action={<Link href="/repairs" className="text-xs text-white/55 hover:text-white">All cases</Link>}>
              Open issues
            </SectionTitle>
            {(cases.data ?? []).length === 0 ? (
              <p className="text-sm text-white/50">No open repair cases.</p>
            ) : (
              <ul className="space-y-2">
                {((cases.data ?? []) as Pick<RepairCase, "id" | "title" | "status">[]).map((c) => (
                  <li key={c.id}>
                    <Link href={`/repairs/${c.id}`} className="flex items-center justify-between gap-2 text-sm hover:underline">
                      <span className="truncate">{c.title}</span>
                      <Badge tone="muted">{labelOf(REPAIR_STATUSES, c.status)}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <SectionTitle>Danger zone</SectionTitle>
            <form action={deleteVehicle}>
              <input type="hidden" name="id" value={vehicle.id} />
              <ConfirmSubmit
                label={
                  <>
                    <Icon name="trash" className="h-4 w-4" /> Delete vehicle
                  </>
                }
                title="Delete this vehicle?"
                description="This permanently deletes the vehicle with all its inspections, service records, maintenance schedules, repair cases and uploaded photos. This cannot be undone."
                confirmLabel="Delete permanently"
              />
            </form>
          </Card>
        </div>
      </div>
    </>
  );
}

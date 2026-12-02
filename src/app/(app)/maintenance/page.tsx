import { requireUser } from "@/lib/auth";
import { getVehiclesWithDefault } from "@/lib/data";
import { computeDue, todayIso, type DueInfo } from "@/lib/maintenance";
import { INTERVAL_SOURCES, labelOf, MAINTENANCE_ITEMS } from "@/lib/constants";
import type { MaintenanceSchedule } from "@/lib/types";
import { Badge, ButtonLink, Card, EmptyState, formatDate, formatKm, PageHeader, SectionTitle, Stat } from "@/components/ui";
import { MaintenanceForm } from "@/components/maintenance-form";
import { SubmitButton } from "@/components/form-bits";
import { createSchedule, deleteSchedule, markDone } from "./actions";

export const metadata = { title: "Maintenance Reminders" };

export default async function MaintenancePage() {
  const { user, supabase } = await requireUser();
  const { vehicles, defaultId } = await getVehiclesWithDefault(supabase, user.id);
  const { data } = await supabase.from("maintenance_schedules").select("*").eq("active", true).order("created_at");
  const today = todayIso();
  const byVehicle = new Map(vehicles.map((v) => [v.id, v]));

  const rows = ((data ?? []) as MaintenanceSchedule[])
    .map((s) => {
      const v = byVehicle.get(s.vehicle_id);
      return { s, v, due: computeDue(s, v?.odometer_km ?? 0, today) };
    })
    .sort((a, b) => rank(a.due) - rank(b.due));

  const overdue = rows.filter((r) => r.due.status === "overdue").length;
  const upcoming = rows.filter((r) => r.due.status === "upcoming").length;

  return (
    <>
      <PageHeader
        eyebrow="Maintenance Assistant"
        title="Maintenance reminders"
        description="Configure intervals from your owner's manual or your own preference. Reminders also appear in Notifications."
      />
      {vehicles.length === 0 ? (
        <EmptyState icon="car" title="Add a vehicle first" action={<ButtonLink href="/garage/new">Add vehicle</ButtonLink>} />
      ) : (
        <>
          <div className="mb-8 grid grid-cols-3 gap-3">
            <Stat label="Overdue" value={overdue} />
            <Stat label="Upcoming" value={upcoming} hint="≤ 30 days or ≤ 1,000 km" />
            <Stat label="Tracked" value={rows.length} />
          </div>

          <section className="mb-10">
            <SectionTitle>Tracked items</SectionTitle>
            {rows.length === 0 ? (
              <p className="text-sm text-white/50">No maintenance items yet. Add one below.</p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {rows.map(({ s, v, due }) => (
                  <Card key={s.id}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-medium">{s.label || labelOf(MAINTENANCE_ITEMS, s.item)}</h3>
                        <p className="text-xs text-white/45">{v ? `${v.make} ${v.model}` : "Vehicle"}</p>
                      </div>
                      <Badge tone={due.status === "overdue" ? "solid" : due.status === "upcoming" ? "default" : "muted"}>
                        {due.status === "unknown" ? "needs data" : due.status}
                      </Badge>
                    </div>
                    <p className="mt-3 text-sm text-white/75">{due.reason || "On schedule"}</p>
                    <dl className="mt-3 grid grid-cols-2 gap-2 text-xs text-white/50">
                      <div>Interval: {[s.interval_km ? `${s.interval_km.toLocaleString("en-IN")} km` : null, s.interval_months ? `${s.interval_months} mo` : null].filter(Boolean).join(" / ") || "fixed date"}</div>
                      <div>Source: {labelOf(INTERVAL_SOURCES, s.interval_source)}</div>
                      <div>Last done: {formatDate(s.last_done_date)} {s.last_done_km != null ? `@ ${formatKm(s.last_done_km)}` : ""}</div>
                      <div>Next: {due.dueDate ? formatDate(due.dueDate) : ""} {due.dueKm != null ? `@ ${formatKm(due.dueKm)}` : ""}</div>
                    </dl>
                    <div className="mt-4 flex gap-2">
                      <form action={markDone}>
                        <input type="hidden" name="id" value={s.id} />
                        <SubmitButton variant="secondary" pendingText="Updating…">
                          Mark done today
                        </SubmitButton>
                      </form>
                      <form action={deleteSchedule}>
                        <input type="hidden" name="id" value={s.id} />
                        <SubmitButton variant="ghost" pendingText="Removing…">
                          Remove
                        </SubmitButton>
                      </form>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <section>
            <SectionTitle>Add maintenance item</SectionTitle>
            <Card>
              <MaintenanceForm action={createSchedule} vehicles={vehicles} defaultVehicleId={defaultId} />
            </Card>
          </section>
        </>
      )}
    </>
  );
}

function rank(d: DueInfo) {
  return { overdue: 0, upcoming: 1, unknown: 2, ok: 3 }[d.status];
}

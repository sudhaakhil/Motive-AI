import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getVehiclesWithDefault } from "@/lib/data";
import { signedUrl } from "@/lib/storage";
import { computeDue, todayIso } from "@/lib/maintenance";
import { generateReminders } from "@/lib/notifications";
import { FUEL_TYPES, labelOf, MAINTENANCE_ITEMS, REPAIR_STATUSES, TRANSMISSIONS } from "@/lib/constants";
import type { MaintenanceSchedule } from "@/lib/types";
import { Badge, ButtonLink, Card, EmptyState, formatDate, formatKm, PageHeader, SectionTitle, Stat } from "@/components/ui";
import { Icon } from "@/components/icons";

export const metadata = { title: "Dashboard" };

const QUICK = [
  { href: "/scan", icon: "scan", label: "Scan damage", text: "Analyse a photo" },
  { href: "/assistant", icon: "chat", label: "Ask the assistant", text: "Symptoms & advice" },
  { href: "/warning-lights", icon: "alert", label: "Warning light", text: "Identify an indicator" },
  { href: "/repair-finder", icon: "map", label: "Repair finder", text: "Workshops nearby" },
];

export default async function DashboardPage() {
  const { user, supabase } = await requireUser();
  const vehiclesWithPhoto = getVehiclesWithDefault(supabase, user.id).then(async ({ vehicles, defaultId }) => {
    const active = vehicles.find((v) => v.id === defaultId) ?? null;
    const photo = await signedUrl(supabase, active?.image_path);
    return { vehicles, active, photo };
  });
  const unreadAfterReminders = generateReminders(supabase, user.id).then(() =>
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  );

  const [{ data: profile }, { vehicles, active, photo }, schedules, openCases, recent, unread] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    vehiclesWithPhoto,
    supabase.from("maintenance_schedules").select("*").eq("active", true),
    supabase.from("repair_cases").select("id, title, status, created_at").neq("status", "resolved").order("created_at", { ascending: false }).limit(5),
    supabase.from("damage_inspections").select("id, summary, created_at").eq("saved", true).order("created_at", { ascending: false }).limit(3),
    unreadAfterReminders,
  ]);

  const today = todayIso();
  const odo = new Map(vehicles.map((v) => [v.id, v.odometer_km]));
  const due = ((schedules.data ?? []) as MaintenanceSchedule[])
    .map((s) => ({ s, d: computeDue(s, odo.get(s.vehicle_id) ?? 0, today) }))
    .filter((x) => x.d.status === "overdue" || x.d.status === "upcoming")
    .sort((a, b) => (a.d.status === b.d.status ? 0 : a.d.status === "overdue" ? -1 : 1));
  const firstName = (profile?.full_name ?? "").split(" ")[0];

  return (
    <>
      <PageHeader eyebrow="Dashboard" title={firstName ? `Welcome back, ${firstName}.` : "Welcome to Motive AI."} description="Your personal space for smarter vehicle care." />

      {vehicles.length === 0 ? (
        <EmptyState
          icon="car"
          title="No vehicle added yet"
          description="Add your first car to start managing its health, maintenance and repair history."
          action={<ButtonLink href="/garage/new">Add vehicle</ButtonLink>}
        />
      ) : (
        active && (
          <Card className="grid gap-0 overflow-hidden p-0 md:grid-cols-[1fr_1.3fr] md:p-0">
            <div className="flex aspect-[16/10] items-center justify-center bg-white/[0.03] md:aspect-auto">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed private URL
                <img src={photo} alt="Active vehicle" className="h-full w-full object-cover grayscale" />
              ) : (
                <Icon name="car" className="h-16 w-16 text-white/20" />
              )}
            </div>
            <div className="p-6">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs uppercase tracking-[0.18em] text-white/45">Active vehicle</p>
                <Link href="/garage" className="text-xs text-white/55 hover:text-white">
                  Change
                </Link>
              </div>
              <h2 className="mt-2 text-2xl font-semibold">
                {active.year} {active.make} {active.model}
              </h2>
              {active.nickname && <p className="text-sm text-white/55">{active.nickname}</p>}
              <dl className="mt-5 grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-xs text-white/40">Odometer</dt>
                  <dd>{formatKm(active.odometer_km)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/40">Fuel</dt>
                  <dd>{labelOf(FUEL_TYPES, active.fuel_type)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/40">Transmission</dt>
                  <dd>{labelOf(TRANSMISSIONS, active.transmission)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-white/40">Last service</dt>
                  <dd>{formatDate(active.last_service_date)}</dd>
                </div>
              </dl>
              <ButtonLink href={`/garage/${active.id}`} variant="secondary" size="sm" className="mt-6">
                Vehicle details <Icon name="arrow" className="h-4 w-4" />
              </ButtonLink>
            </div>
          </Card>
        )
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {QUICK.map((q) => (
          <Link key={q.href} href={q.href} className="group rounded-2xl border border-white/12 p-5 transition-colors hover:border-white hover:bg-white hover:text-black">
            <Icon name={q.icon} />
            <p className="mt-4 text-sm font-medium">{q.label}</p>
            <p className="text-xs text-white/45 group-hover:text-black/60">{q.text}</p>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-3 gap-3">
        <Stat label="Vehicles" value={vehicles.length} />
        <Stat label="Open issues" value={(openCases.data ?? []).length} />
        <Stat label="Unread alerts" value={unread.count ?? 0} />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <Card>
          <SectionTitle action={<Link href="/maintenance" className="text-xs text-white/55 hover:text-white">All</Link>}>Maintenance</SectionTitle>
          {due.length === 0 ? (
            <p className="text-sm text-white/50">Nothing due based on your configured intervals.</p>
          ) : (
            <ul className="space-y-3">
              {due.slice(0, 5).map(({ s, d }) => (
                <li key={s.id} className="flex items-start justify-between gap-2 text-sm">
                  <div>
                    <p>{s.label || labelOf(MAINTENANCE_ITEMS, s.item)}</p>
                    <p className="text-xs text-white/45">{d.reason}</p>
                  </div>
                  <Badge tone={d.status === "overdue" ? "solid" : "default"}>{d.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <SectionTitle action={<Link href="/repairs" className="text-xs text-white/55 hover:text-white">All</Link>}>Open issues</SectionTitle>
          {(openCases.data ?? []).length === 0 ? (
            <p className="text-sm text-white/50">No open repair cases.</p>
          ) : (
            <ul className="space-y-3">
              {(openCases.data ?? []).map((c) => (
                <li key={c.id}>
                  <Link href={`/repairs/${c.id}`} className="flex items-start justify-between gap-2 text-sm hover:underline">
                    <span className="line-clamp-2">{c.title}</span>
                    <Badge tone="muted">{labelOf(REPAIR_STATUSES, c.status)}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <SectionTitle action={<Link href="/history" className="text-xs text-white/55 hover:text-white">Timeline</Link>}>Recent inspections</SectionTitle>
          {(recent.data ?? []).length === 0 ? (
            <p className="text-sm text-white/50">No saved inspections yet.</p>
          ) : (
            <ul className="space-y-3">
              {(recent.data ?? []).map((r) => (
                <li key={r.id}>
                  <Link href={`/scan/${r.id}`} className="block text-sm hover:underline">
                    <span className="line-clamp-2">{r.summary}</span>
                    <span className="text-xs text-white/45">{formatDate(r.created_at)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

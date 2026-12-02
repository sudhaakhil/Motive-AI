import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { computeDue, todayIso } from "@/lib/maintenance";
import { labelOf, MAINTENANCE_ITEMS } from "@/lib/constants";
import type { MaintenanceSchedule } from "@/lib/types";

type NewNotification = {
  user_id: string;
  type: "maintenance_upcoming" | "maintenance_overdue" | "repair_unresolved" | "service_followup";
  title: string;
  body: string;
  link: string;
  dedupe_key: string;
};

/**
 * Build reminder notifications from the database.
 * - Works with the user's own client (RLS → only their rows) or the admin client (cron, all users).
 * - `dedupe_key` + a unique index guarantee each reminder is created only once per period.
 * This creates IN-APP notifications only; it does not claim any email/push delivery.
 */
export async function generateReminders(supabase: SupabaseClient, onlyUserId?: string) {
  const today = todayIso();
  const month = today.slice(0, 7);
  const out: NewNotification[] = [];

  // 1. Maintenance schedules
  let sq = supabase
    .from("maintenance_schedules")
    .select("*, vehicles!inner(id, user_id, make, model, odometer_km, nickname)")
    .eq("active", true)
    .limit(2000);
  if (onlyUserId) sq = sq.eq("user_id", onlyUserId);

  // 2. Repair cases still open/unresolved for more than 7 days (one reminder per month)
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  let rq = supabase
    .from("repair_cases")
    .select("id, user_id, title, status, created_at")
    .in("status", ["open", "in_repair", "unresolved", "needs_verification"])
    .lt("created_at", weekAgo)
    .limit(2000);
  if (onlyUserId) rq = rq.eq("user_id", onlyUserId);
  // 3. Service follow-up: 7–30 days after a service, ask if everything is fine (once per record)
  const monthAgo = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const weekAgoDate = weekAgo.slice(0, 10);
  let fq = supabase
    .from("service_records")
    .select("id, user_id, service_date, workshop_name")
    .gte("service_date", monthAgo)
    .lte("service_date", weekAgoDate)
    .limit(2000);
  if (onlyUserId) fq = fq.eq("user_id", onlyUserId);

  const [{ data: schedules }, { data: cases }, { data: services }] = await Promise.all([sq, rq, fq]);
  for (const row of (schedules ?? []) as (MaintenanceSchedule & {
    user_id: string;
    vehicles: { make: string; model: string; odometer_km: number; nickname: string | null };
  })[]) {
    const due = computeDue(row, row.vehicles.odometer_km, today);
    if (due.status !== "overdue" && due.status !== "upcoming") continue;
    const itemLabel = row.label || labelOf(MAINTENANCE_ITEMS, row.item);
    const car = row.vehicles.nickname || `${row.vehicles.make} ${row.vehicles.model}`;
    const overdue = due.status === "overdue";
    out.push({
      user_id: row.user_id,
      type: overdue ? "maintenance_overdue" : "maintenance_upcoming",
      title: `${itemLabel} ${overdue ? "is overdue" : "is coming up"} — ${car}`,
      body: due.reason,
      link: "/maintenance",
      // one reminder per item, per status, per due point
      dedupe_key: `maint:${row.id}:${due.status}:${due.dueDate ?? ""}:${due.dueKm ?? ""}`,
    });
  }

  for (const c of cases ?? []) {
    out.push({
      user_id: c.user_id,
      type: "repair_unresolved",
      title: `Issue still ${c.status === "needs_verification" ? "awaiting verification" : "open"}: ${c.title}`.slice(0, 200),
      body: "Update the repair case or verify the repair so your history stays accurate.",
      link: `/repairs/${c.id}`,
      dedupe_key: `repair:${c.id}:${month}`,
    });
  }

  for (const s of services ?? []) {
    out.push({
      user_id: s.user_id,
      type: "service_followup",
      title: `How is your car after the ${s.service_date} service?`,
      body: `${s.workshop_name ? `Serviced at ${s.workshop_name}. ` : ""}If a problem came back, open a repair case to track it.`,
      link: "/repairs",
      dedupe_key: `followup:${s.id}`,
    });
  }

  if (out.length === 0) return { created: 0 };
  const { data, error } = await supabase
    .from("notifications")
    .upsert(out, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true })
    .select("id");
  if (error) {
    console.error("[notifications] generate failed:", error.code);
    return { created: 0 };
  }
  return { created: data?.length ?? 0 };
}

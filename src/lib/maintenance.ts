import type { MaintenanceSchedule } from "@/lib/types";

/**
 * Pure functions that compute when a maintenance item is due.
 * They only use intervals the USER entered — nothing is invented.
 */
export const UPCOMING_DAYS = 30;
export const UPCOMING_KM = 1000;

export type DueStatus = "overdue" | "upcoming" | "ok" | "unknown";

export type DueInfo = {
  status: DueStatus;
  dueDate: string | null;
  dueKm: number | null;
  daysLeft: number | null;
  kmLeft: number | null;
  reason: string;
};

function addMonths(dateStr: string, months: number) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

function daysBetween(fromIso: string, toIso: string) {
  const a = Date.parse(`${fromIso}T00:00:00Z`);
  const b = Date.parse(`${toIso}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

export function computeDue(s: MaintenanceSchedule, odometerKm: number, todayIso: string): DueInfo {
  let dueDate: string | null = s.due_date;
  if (!dueDate && s.interval_months && s.last_done_date) dueDate = addMonths(s.last_done_date, s.interval_months);
  const dueKm = s.interval_km != null && s.last_done_km != null ? s.last_done_km + s.interval_km : null;

  const daysLeft = dueDate ? daysBetween(todayIso, dueDate) : null;
  const kmLeft = dueKm != null ? dueKm - odometerKm : null;

  if (daysLeft == null && kmLeft == null) {
    return {
      status: "unknown",
      dueDate,
      dueKm,
      daysLeft,
      kmLeft,
      reason: "Add when this was last done to calculate the next due point.",
    };
  }

  const overdue = (daysLeft != null && daysLeft < 0) || (kmLeft != null && kmLeft < 0);
  const upcoming =
    (daysLeft != null && daysLeft <= UPCOMING_DAYS) || (kmLeft != null && kmLeft <= UPCOMING_KM);

  const parts: string[] = [];
  if (daysLeft != null) parts.push(daysLeft < 0 ? `${-daysLeft} days overdue` : `due in ${daysLeft} days`);
  if (kmLeft != null) parts.push(kmLeft < 0 ? `${-kmLeft} km overdue` : `due in ${kmLeft} km`);

  return {
    status: overdue ? "overdue" : upcoming ? "upcoming" : "ok",
    dueDate,
    dueKm,
    daysLeft,
    kmLeft,
    reason: parts.join(" · "),
  };
}

export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

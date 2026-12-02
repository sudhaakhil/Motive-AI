"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fieldErrors, formToObject, MaintenanceSchema } from "@/lib/validation";
import { isUuid } from "@/lib/data";
import type { ActionState } from "@/lib/types";

export async function createSchedule(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user, supabase } = await requireUser();
  const parsed = MaintenanceSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const { error } = await supabase.from("maintenance_schedules").insert({ ...parsed.data, user_id: user.id });
  if (error) return { error: "Could not save the reminder. Check the vehicle and values." };
  revalidatePath("/maintenance");
  return { ok: true, message: "Maintenance item added." };
}

/** Mark an item as done today at the vehicle's current odometer (resets the cycle). */
export async function markDone(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  const { data: s } = await supabase
    .from("maintenance_schedules")
    .select("id, item, due_date, interval_months, vehicles(odometer_km)")
    .eq("id", id)
    .maybeSingle();
  if (!s) return;
  const odo = (s.vehicles as unknown as { odometer_km: number } | null)?.odometer_km ?? null;
  const today = new Date().toISOString().slice(0, 10);
  const update: Record<string, unknown> = { last_done_date: today, last_done_km: odo };
  // Fixed-date items (insurance / PUC) roll forward by their month interval if one is set
  if (s.due_date && s.interval_months) {
    const d = new Date(`${s.due_date}T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + s.interval_months);
    update.due_date = d.toISOString().slice(0, 10);
  }
  await supabase.from("maintenance_schedules").update(update).eq("id", id);
  revalidatePath("/maintenance");
}

export async function deleteSchedule(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (isUuid(id)) await supabase.from("maintenance_schedules").delete().eq("id", id);
  revalidatePath("/maintenance");
}

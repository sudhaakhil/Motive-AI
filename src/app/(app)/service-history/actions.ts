"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { fieldErrors, formToObject, ServiceRecordSchema } from "@/lib/validation";
import { isOwnPath } from "@/lib/storage";
import { isUuid } from "@/lib/data";
import { MEDIA_BUCKET } from "@/lib/env";
import type { ActionState } from "@/lib/types";

export async function createServiceRecord(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user, supabase } = await requireUser();
  const parsed = ServiceRecordSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.invoice_path && !isOwnPath(user.id, d.invoice_path, "invoices")) return { error: "Invalid invoice file." };

  const { data: vehicle } = await supabase
    .from("vehicles")
    .select("id, odometer_km, last_service_date")
    .eq("id", d.vehicle_id)
    .maybeSingle();
  if (!vehicle) return { error: "Select one of your vehicles." };

  const { error } = await supabase.from("service_records").insert({ ...d, user_id: user.id });
  if (error) return { error: "Could not save the service record." };

  // Keep the vehicle profile in sync with the newest information
  const vehicleUpdate: Record<string, unknown> = {};
  if (!vehicle.last_service_date || d.service_date > vehicle.last_service_date) vehicleUpdate.last_service_date = d.service_date;
  if (d.odometer_km != null && d.odometer_km > vehicle.odometer_km) vehicleUpdate.odometer_km = d.odometer_km;
  if (Object.keys(vehicleUpdate).length) await supabase.from("vehicles").update(vehicleUpdate).eq("id", vehicle.id);
  if (d.odometer_km != null) {
    await supabase.from("odometer_logs").insert({
      user_id: user.id,
      vehicle_id: vehicle.id,
      reading_km: d.odometer_km,
      source: "service_record",
      recorded_at: `${d.service_date}T12:00:00Z`,
    });
  }

  revalidatePath("/service-history");
  return { ok: true, message: "Service record saved." };
}

export async function deleteServiceRecord(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  const { data } = await supabase.from("service_records").select("invoice_path").eq("id", id).maybeSingle();
  if (!data) return;
  await supabase.from("service_records").delete().eq("id", id);
  if (data.invoice_path) await supabase.storage.from(MEDIA_BUCKET).remove([data.invoice_path]);
  revalidatePath("/service-history");
}

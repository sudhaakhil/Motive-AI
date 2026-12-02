"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { fieldErrors, formToObject, VehicleSchema } from "@/lib/validation";
import { isOwnPath } from "@/lib/storage";
import { MEDIA_BUCKET } from "@/lib/env";
import type { ActionState } from "@/lib/types";

export async function createVehicle(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user, supabase } = await requireUser();
  const parsed = VehicleSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const data = parsed.data;
  if (data.image_path && !isOwnPath(user.id, data.image_path, "vehicles")) return { error: "Invalid image." };

  const { data: vehicle, error } = await supabase
    .from("vehicles")
    .insert({ ...data, user_id: user.id })
    .select("id")
    .single();
  if (error || !vehicle) return { error: "Could not save the vehicle. Please try again." };

  await supabase.from("odometer_logs").insert({
    user_id: user.id,
    vehicle_id: vehicle.id,
    reading_km: data.odometer_km,
    source: "vehicle_created",
  });

  // First vehicle becomes the active one automatically
  const { data: profile } = await supabase.from("profiles").select("active_vehicle_id").eq("id", user.id).maybeSingle();
  if (!profile?.active_vehicle_id) {
    await supabase.from("profiles").upsert({ id: user.id, active_vehicle_id: vehicle.id });
  }

  revalidatePath("/garage");
  redirect(`/garage/${vehicle.id}`);
}

export async function updateVehicle(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user, supabase } = await requireUser();
  const parsed = VehicleSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const data = parsed.data;
  if (data.image_path && !isOwnPath(user.id, data.image_path, "vehicles")) return { error: "Invalid image." };

  const { data: before } = await supabase
    .from("vehicles")
    .select("odometer_km, image_path")
    .eq("id", id)
    .maybeSingle();
  if (!before) return { error: "Vehicle not found." };

  // Keep the existing photo unless a new one was uploaded
  const update = { ...data, image_path: data.image_path ?? before.image_path };
  const { error } = await supabase.from("vehicles").update(update).eq("id", id);
  if (error) return { error: "Could not update the vehicle." };

  if (before.odometer_km !== data.odometer_km) {
    await supabase
      .from("odometer_logs")
      .insert({ user_id: user.id, vehicle_id: id, reading_km: data.odometer_km, source: "manual" });
  }
  if (data.image_path && before.image_path && data.image_path !== before.image_path) {
    await supabase.storage.from(MEDIA_BUCKET).remove([before.image_path]);
  }

  revalidatePath(`/garage/${id}`);
  redirect(`/garage/${id}`);
}

export async function deleteVehicle(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const { data: v } = await supabase.from("vehicles").select("id, image_path").eq("id", id).maybeSingle();
  if (!v) redirect("/garage");

  // Collect this vehicle's files so they are removed from storage too
  const [insp, diag, svc, rep] = await Promise.all([
    supabase.from("damage_inspections").select("image_path").eq("vehicle_id", id),
    supabase.from("diagnostic_reports").select("image_path").eq("vehicle_id", id),
    supabase.from("service_records").select("invoice_path").eq("vehicle_id", id),
    supabase.from("repair_cases").select("after_image_paths").eq("vehicle_id", id),
  ]);
  const paths = [
    v.image_path,
    ...(insp.data ?? []).map((r) => r.image_path),
    ...(diag.data ?? []).map((r) => r.image_path),
    ...(svc.data ?? []).map((r) => r.invoice_path),
    ...(rep.data ?? []).flatMap((r) => r.after_image_paths ?? []),
  ].filter((p): p is string => !!p);

  await supabase.from("vehicles").delete().eq("id", id); // child rows cascade
  if (paths.length) await supabase.storage.from(MEDIA_BUCKET).remove(paths);

  revalidatePath("/garage");
  redirect("/garage");
}

export async function setActiveVehicle(formData: FormData) {
  const { user, supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  // RLS policy checks owns_vehicle(active_vehicle_id)
  await supabase.from("profiles").upsert({ id: user.id, active_vehicle_id: id || null });
  revalidatePath("/garage");
  revalidatePath("/dashboard");
}

export async function logOdometer(formData: FormData) {
  const { user, supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const reading = Number(formData.get("reading_km"));
  if (!Number.isInteger(reading) || reading < 0 || reading > 2_000_000) return;
  const { error } = await supabase.from("vehicles").update({ odometer_km: reading }).eq("id", id);
  if (!error) {
    await supabase.from("odometer_logs").insert({ user_id: user.id, vehicle_id: id, reading_km: reading, source: "manual" });
  }
  revalidatePath(`/garage/${id}`);
}

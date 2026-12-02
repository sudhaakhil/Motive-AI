"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { MEDIA_BUCKET } from "@/lib/env";
import { isUuid } from "@/lib/data";
import type { DamageReport } from "@/lib/ai/schemas";

export async function saveInspection(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  await supabase.from("damage_inspections").update({ saved: true }).eq("id", id);
  revalidatePath(`/scan/${id}`);
}

export async function discardInspection(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) redirect("/scan");
  const { data } = await supabase.from("damage_inspections").select("image_path").eq("id", id).maybeSingle();
  if (data) {
    await supabase.from("damage_inspections").delete().eq("id", id);
    if (data.image_path) await supabase.storage.from(MEDIA_BUCKET).remove([data.image_path]);
  }
  redirect("/scan");
}

/** Turn an inspection into a tracked repair case (also saves the inspection). */
export async function createCaseFromInspection(formData: FormData) {
  const { user, supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  const { data: insp } = await supabase
    .from("damage_inspections")
    .select("id, vehicle_id, report, summary")
    .eq("id", id)
    .maybeSingle();
  if (!insp) return;
  const report = insp.report as DamageReport;
  const first = report.findings?.[0];

  const { data: existing } = await supabase
    .from("repair_cases")
    .select("id")
    .eq("source_type", "damage_inspection")
    .eq("source_id", id)
    .maybeSingle();
  if (existing) redirect(`/repairs/${existing.id}`);

  await supabase.from("damage_inspections").update({ saved: true }).eq("id", id);
  const { data: created } = await supabase
    .from("repair_cases")
    .insert({
      user_id: user.id,
      vehicle_id: insp.vehicle_id,
      title: first ? `${first.area}: ${first.damage_category.replace(/_/g, " ")}`.slice(0, 200) : "Visible damage (AI inspection)",
      description: (insp.summary ?? "").slice(0, 4000),
      source_type: "damage_inspection",
      source_id: id,
      repair_category: first?.repair_category ?? null,
      status: "open",
    })
    .select("id")
    .single();
  revalidatePath("/repairs");
  if (created) redirect(`/repairs/${created.id}`);
}

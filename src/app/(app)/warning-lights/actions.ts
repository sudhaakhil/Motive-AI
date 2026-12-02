"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { MEDIA_BUCKET } from "@/lib/env";
import { isUuid } from "@/lib/data";
import type { WarningReport } from "@/lib/ai/schemas";

export async function saveDiagnostic(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  await supabase.from("diagnostic_reports").update({ saved: true }).eq("id", id);
  revalidatePath(`/warning-lights/${id}`);
}

export async function discardDiagnostic(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) redirect("/warning-lights");
  const { data } = await supabase.from("diagnostic_reports").select("image_path").eq("id", id).maybeSingle();
  if (data) {
    await supabase.from("diagnostic_reports").delete().eq("id", id);
    if (data.image_path) await supabase.storage.from(MEDIA_BUCKET).remove([data.image_path]);
  }
  redirect("/warning-lights");
}

export async function createCaseFromDiagnostic(formData: FormData) {
  const { user, supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) return;
  const { data: d } = await supabase
    .from("diagnostic_reports")
    .select("id, vehicle_id, title, report")
    .eq("id", id)
    .maybeSingle();
  if (!d) return;
  const { data: existing } = await supabase
    .from("repair_cases")
    .select("id")
    .eq("source_type", "diagnostic_report")
    .eq("source_id", id)
    .maybeSingle();
  if (existing) redirect(`/repairs/${existing.id}`);

  const report = d.report as WarningReport | null;
  await supabase.from("diagnostic_reports").update({ saved: true }).eq("id", id);
  const { data: created } = await supabase
    .from("repair_cases")
    .insert({
      user_id: user.id,
      vehicle_id: d.vehicle_id,
      title: `Warning light: ${d.title}`.slice(0, 200),
      description: report?.indicators.map((i) => `${i.name}: ${i.general_meaning}`).join("\n").slice(0, 4000) ?? null,
      source_type: "diagnostic_report",
      source_id: id,
      repair_category: report?.repair_category ?? null,
      status: "open",
    })
    .select("id")
    .single();
  revalidatePath("/repairs");
  if (created) redirect(`/repairs/${created.id}`);
}

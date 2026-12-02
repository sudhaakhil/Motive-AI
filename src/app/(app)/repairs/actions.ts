"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { fieldErrors, formToObject, RepairCaseSchema, VerificationSchema } from "@/lib/validation";
import { isOwnPath } from "@/lib/storage";
import { isUuid } from "@/lib/data";
import { MEDIA_BUCKET } from "@/lib/env";
import type { ActionState } from "@/lib/types";

export async function createRepairCase(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user, supabase } = await requireUser();
  const parsed = RepairCaseSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const { data, error } = await supabase
    .from("repair_cases")
    .insert({ ...parsed.data, user_id: user.id, status: "open" })
    .select("id")
    .single();
  if (error || !data) return { error: "Could not create the repair case." };
  revalidatePath("/repairs");
  redirect(`/repairs/${data.id}`);
}

export async function setRepairStatus(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!isUuid(id) || !["open", "in_repair"].includes(status)) return;
  await supabase.from("repair_cases").update({ status }).eq("id", id);
  revalidatePath(`/repairs/${id}`);
}

/**
 * Record the repair outcome.
 * Rules (so the app never over-claims a fix):
 *  - If the owner says the original symptom remains → status is forced to "unresolved".
 *  - If the owner is unsure → status cannot be "resolved"; it becomes "needs_verification".
 *  - Photos alone never mark a case resolved — only the owner's confirmation does.
 */
export async function submitVerification(id: string, _prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user, supabase } = await requireUser();
  if (!isUuid(id)) return { error: "Invalid case." };
  const parsed = VerificationSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;

  const newPaths = String(formData.get("after_image_paths") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (newPaths.some((p) => !isOwnPath(user.id, p, "repairs"))) return { error: "Invalid photo." };

  const { data: existing } = await supabase.from("repair_cases").select("after_image_paths").eq("id", id).maybeSingle();
  if (!existing) return { error: "Repair case not found." };

  let status: string = d.final_status;
  if (d.symptom_persists === "yes") status = "unresolved";
  else if (d.symptom_persists === "unsure" && status === "resolved") status = "needs_verification";

  const allPaths = [...(existing.after_image_paths ?? []), ...newPaths].slice(0, 6);
  const now = new Date().toISOString();
  const { error } = await supabase
    .from("repair_cases")
    .update({
      mechanic_work: d.mechanic_work,
      workshop_name: d.workshop_name,
      symptom_persists: d.symptom_persists,
      verification_notes: d.verification_notes,
      after_image_paths: allPaths,
      status,
      verified_at: now,
      resolved_at: status === "resolved" ? now : null,
    })
    .eq("id", id);
  if (error) return { error: "Could not save the verification." };

  revalidatePath(`/repairs/${id}`);
  revalidatePath("/repairs");
  const msg =
    status === "resolved"
      ? "Marked as resolved based on your confirmation."
      : status === "unresolved"
        ? "Marked as unresolved because the symptom remains. Consider a second opinion."
        : "Marked as needing further verification.";
  return { ok: true, message: msg };
}

export async function deleteRepairCase(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!isUuid(id)) redirect("/repairs");
  const { data } = await supabase.from("repair_cases").select("after_image_paths").eq("id", id).maybeSingle();
  if (data) {
    await supabase.from("repair_cases").delete().eq("id", id);
    if (data.after_image_paths?.length) await supabase.storage.from(MEDIA_BUCKET).remove(data.after_image_paths);
  }
  revalidatePath("/repairs");
  redirect("/repairs");
}

"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { generateReminders } from "@/lib/notifications";
import { isUuid } from "@/lib/data";

export async function markRead(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (isUuid(id)) await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/notifications");
}

export async function markAllRead() {
  const { supabase } = await requireUser();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/notifications");
}

export async function deleteNotification(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (isUuid(id)) await supabase.from("notifications").delete().eq("id", id);
  revalidatePath("/notifications");
}

/** Manually re-run the reminder check for the signed-in user. */
export async function refreshReminders() {
  const { user, supabase } = await requireUser();
  await generateReminders(supabase, user.id);
  revalidatePath("/notifications");
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/lib/data";

export async function deleteConversation(formData: FormData) {
  const { supabase } = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (isUuid(id)) await supabase.from("ai_conversations").delete().eq("id", id); // messages cascade
  revalidatePath("/assistant");
  redirect("/assistant");
}

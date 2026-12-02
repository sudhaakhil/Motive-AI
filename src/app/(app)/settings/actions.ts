"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import type { ActionState } from "@/lib/types";

const ProfileSchema = z.object({
  full_name: z.string().trim().max(100, "Max 100 characters"),
  city: z.string().trim().max(100, "Max 100 characters"),
});

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { user, supabase } = await requireUser();
  const parsed = ProfileSchema.safeParse({
    full_name: formData.get("full_name") ?? "",
    city: formData.get("city") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid input" };
  const { error } = await supabase
    .from("profiles")
    .upsert({ id: user.id, full_name: parsed.data.full_name || null, city: parsed.data.city || null });
  if (error) return { error: "Could not save your profile." };
  revalidatePath("/settings");
  return { ok: true, message: "Profile saved." };
}

const PasswordSchema = z
  .object({
    password: z.string().min(8, "Password must be at least 8 characters").max(72),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Passwords do not match" });

export async function changePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const { supabase } = await requireUser();
  const parsed = PasswordSchema.safeParse({ password: formData.get("password"), confirm: formData.get("confirm") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid password" };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: error.message };
  return { ok: true, message: "Password updated." };
}

import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AiError } from "@/lib/ai/provider";
import { isUuid } from "@/lib/data";
import type { Vehicle } from "@/lib/types";

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Map any thrown error to a safe JSON response (no stack traces or internal details). */
export function handleApiError(err: unknown) {
  if (err instanceof AiError) return jsonError(err.userMessage, err.status);
  console.error("[api] unexpected error:", err instanceof Error ? err.name : "unknown");
  return jsonError("Something went wrong. Please try again.", 500);
}

/** Load a vehicle by id — RLS guarantees it belongs to the signed-in user. */
export async function loadOwnVehicle(supabase: SupabaseClient, id: unknown) {
  if (typeof id !== "string" || !isUuid(id)) return null;
  const { data } = await supabase.from("vehicles").select("*").eq("id", id).maybeSingle();
  return (data as Vehicle | null) ?? null;
}

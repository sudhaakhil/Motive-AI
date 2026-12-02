import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getUserForApi } from "@/lib/auth";
import { generateAi, type AiMessage } from "@/lib/ai/provider";
import { assistantSystemPrompt, detectSafetyCritical, vehicleContextBlock } from "@/lib/ai/prompts";
import { consumeAiQuota } from "@/lib/rate-limit";
import { handleApiError, jsonError, loadOwnVehicle } from "@/lib/api-helpers";
import { computeDue, todayIso } from "@/lib/maintenance";
import { labelOf, MAINTENANCE_ITEMS } from "@/lib/constants";
import type { MaintenanceSchedule, Vehicle } from "@/lib/types";

export const maxDuration = 60;

const Body = z.object({
  conversationId: z.string().uuid().nullable().optional(),
  vehicleId: z.string().uuid().nullable().optional(),
  message: z.string().trim().min(1, "Type a message").max(4000, "Message is too long (max 4000 characters)"),
});

/** Build the authorised context block from the user's own data (RLS-protected queries). */
async function buildContext(supabase: SupabaseClient, vehicle: Vehicle | null) {
  if (!vehicle) return vehicleContextBlock(null);
  const [services, inspections, cases, schedules] = await Promise.all([
    supabase
      .from("service_records")
      .select("service_date, odometer_km, service_type, items, description, workshop_name")
      .eq("vehicle_id", vehicle.id)
      .order("service_date", { ascending: false })
      .limit(6),
    supabase
      .from("damage_inspections")
      .select("created_at, summary")
      .eq("vehicle_id", vehicle.id)
      .eq("saved", true)
      .order("created_at", { ascending: false })
      .limit(3),
    supabase
      .from("repair_cases")
      .select("title, status, description, mechanic_work, created_at")
      .eq("vehicle_id", vehicle.id)
      .order("created_at", { ascending: false })
      .limit(6),
    supabase.from("maintenance_schedules").select("*").eq("vehicle_id", vehicle.id).eq("active", true),
  ]);

  const lines: string[] = [vehicleContextBlock(vehicle)];
  if (vehicle.last_service_date) lines.push(`Last service date (owner-entered): ${vehicle.last_service_date}`);
  lines.push(
    "Recent service records:",
    ...((services.data ?? []).length
      ? (services.data ?? []).map(
          (s) =>
            `- ${s.service_date} @ ${s.odometer_km ?? "?"} km: ${s.service_type}${s.items?.length ? ` (${s.items.join(", ")})` : ""}${s.description ? ` — ${String(s.description).slice(0, 200)}` : ""}`
        )
      : ["- none recorded"])
  );
  lines.push(
    "Repair cases / complaints:",
    ...((cases.data ?? []).length
      ? (cases.data ?? []).map(
          (c) => `- [${c.status}] ${c.title}${c.mechanic_work ? ` — mechanic did: ${String(c.mechanic_work).slice(0, 160)}` : ""}`
        )
      : ["- none"])
  );
  lines.push(
    "Recent AI exterior inspections:",
    ...((inspections.data ?? []).length
      ? (inspections.data ?? []).map((i) => `- ${String(i.created_at).slice(0, 10)}: ${String(i.summary ?? "").slice(0, 200)}`)
      : ["- none"])
  );
  const today = todayIso();
  const sched = (schedules.data ?? []) as MaintenanceSchedule[];
  lines.push(
    "Owner-configured maintenance intervals (use ONLY these for timing):",
    ...(sched.length
      ? sched.map((s) => {
          const d = computeDue(s, vehicle.odometer_km, today);
          return `- ${s.label || labelOf(MAINTENANCE_ITEMS, s.item)}: every ${s.interval_km ?? "—"} km / ${s.interval_months ?? "—"} months (source: ${s.interval_source}); status: ${d.status}${d.reason ? ` (${d.reason})` : ""}`;
        })
      : ["- none configured (tell the owner to check the owner's manual)"])
  );
  return lines.join("\n");
}

/** POST /api/assistant → { conversationId, reply, safety } */
export async function POST(request: NextRequest) {
  const ctx = await getUserForApi();
  if (!ctx) return jsonError("Please sign in.", 401);
  const { user, supabase } = ctx;

  try {
    const parsed = Body.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid request", 400);
    const { message } = parsed.data;

    // Existing conversation (must belong to the user — RLS) or a new one
    let conversationId = parsed.data.conversationId ?? null;
    let vehicleId = parsed.data.vehicleId ?? null;
    if (conversationId) {
      const { data: conv } = await supabase
        .from("ai_conversations")
        .select("id, vehicle_id")
        .eq("id", conversationId)
        .maybeSingle();
      if (!conv) return jsonError("Conversation not found.", 404);
      vehicleId = conv.vehicle_id;
    }
    const vehicle = vehicleId ? await loadOwnVehicle(supabase, vehicleId) : null;
    if (vehicleId && !vehicle && !conversationId) return jsonError("Select one of your vehicles.", 400);

    if (!(await consumeAiQuota(supabase))) {
      return jsonError("Daily AI limit reached. Please try again tomorrow.", 429);
    }

    if (!conversationId) {
      const { data: conv, error } = await supabase
        .from("ai_conversations")
        .insert({ user_id: user.id, vehicle_id: vehicle?.id ?? null, title: message.slice(0, 80) })
        .select("id")
        .single();
      if (error || !conv) throw new Error("conversation_create_failed");
      conversationId = conv.id as string;
    }

    // Previous messages (most recent 20) for multi-turn context
    const { data: history } = await supabase
      .from("ai_messages")
      .select("role, content")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(20);
    const prior: AiMessage[] = (history ?? [])
      .reverse()
      .map((m) => ({ role: m.role as "user" | "assistant", text: m.content as string }));

    // The conversation must alternate and start with a user turn
    while (prior.length && prior[0].role !== "user") prior.shift();

    const safety = detectSafetyCritical(message);
    const context = await buildContext(supabase, vehicle);

    await supabase.from("ai_messages").insert({
      conversation_id: conversationId,
      user_id: user.id,
      role: "user",
      content: message,
      safety_flag: safety,
    });

    const ai = await generateAi({
      system: assistantSystemPrompt(context),
      maxTokens: 2500,
      messages: [...prior, { role: "user", text: message }],
    });
    const reply = ai.text.slice(0, 20000);

    await supabase.from("ai_messages").insert({
      conversation_id: conversationId,
      user_id: user.id,
      role: "assistant",
      content: reply,
      safety_flag: safety,
    });
    await supabase.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);

    return NextResponse.json({ conversationId, reply, safety });
  } catch (err) {
    return handleApiError(err);
  }
}

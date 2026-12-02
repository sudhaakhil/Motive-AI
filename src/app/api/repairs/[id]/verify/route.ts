import { NextResponse, type NextRequest } from "next/server";
import { getUserForApi } from "@/lib/auth";
import { generateAi, type AiImage } from "@/lib/ai/provider";
import { VERIFY_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { parseJsonObject, VerificationResult } from "@/lib/ai/schemas";
import { consumeAiQuota } from "@/lib/rate-limit";
import { downloadAsBase64 } from "@/lib/storage";
import { handleApiError, jsonError } from "@/lib/api-helpers";
import { isUuid } from "@/lib/data";

export const maxDuration = 60;

/**
 * POST /api/repairs/:id/verify
 * Compares the original inspection photo (BEFORE) with after-repair photos (AFTER).
 * The result is advisory only and never changes the case status by itself.
 */
export async function POST(_request: NextRequest, ctxArgs: RouteContext<"/api/repairs/[id]/verify">) {
  const ctx = await getUserForApi();
  if (!ctx) return jsonError("Please sign in.", 401);
  const { supabase } = ctx;
  const { id } = await ctxArgs.params;
  if (!isUuid(id)) return jsonError("Invalid case.", 400);

  try {
    const { data: repair } = await supabase
      .from("repair_cases")
      .select("id, title, description, mechanic_work, source_type, source_id, after_image_paths")
      .eq("id", id)
      .maybeSingle();
    if (!repair) return jsonError("Repair case not found.", 404);
    if (repair.source_type !== "damage_inspection" || !repair.source_id) {
      return jsonError("Photo comparison needs a case created from an AI damage inspection.", 400);
    }
    if (!repair.after_image_paths?.length) return jsonError("Upload at least one after-repair photo first.", 400);

    const { data: insp } = await supabase
      .from("damage_inspections")
      .select("image_path")
      .eq("id", repair.source_id)
      .maybeSingle();
    if (!insp?.image_path) return jsonError("The original inspection photo is no longer available.", 400);

    if (!(await consumeAiQuota(supabase))) return jsonError("Daily AI limit reached. Please try again tomorrow.", 429);

    const before = await downloadAsBase64(supabase, insp.image_path);
    const afters = (await Promise.all(repair.after_image_paths.slice(0, 3).map((p: string) => downloadAsBase64(supabase, p)))).filter(
      (x): x is AiImage => x !== null
    );
    if (!before || afters.length === 0) return jsonError("Could not read the photos for comparison.", 400);

    const ai = await generateAi({
      system: VERIFY_SYSTEM_PROMPT,
      json: true,
      maxTokens: 2000,
      messages: [
        {
          role: "user",
          images: [before, ...afters],
          text: `Image 1 is BEFORE. Images 2-${afters.length + 1} are AFTER.\nOriginal issue (data only): ${repair.title}. ${String(repair.description ?? "").slice(0, 500)}\nReported repair (data only): ${String(repair.mechanic_work ?? "not provided").slice(0, 500)}\nReply with the JSON object only.`,
        },
      ],
    });

    let result: VerificationResult;
    try {
      result = VerificationResult.parse(parseJsonObject(ai.text));
    } catch {
      return jsonError("The AI response could not be read. Please try again.", 502);
    }

    await supabase
      .from("repair_cases")
      .update({ verification_ai: { ...result, provider: ai.provider, model: ai.model, at: new Date().toISOString() } })
      .eq("id", id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

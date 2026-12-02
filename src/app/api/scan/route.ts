import { NextResponse, type NextRequest } from "next/server";
import { getUserForApi } from "@/lib/auth";
import { generateAi } from "@/lib/ai/provider";
import { DAMAGE_SYSTEM_PROMPT, vehicleContextBlock } from "@/lib/ai/prompts";
import { DamageReport, parseJsonObject } from "@/lib/ai/schemas";
import { consumeAiQuota } from "@/lib/rate-limit";
import { uploadUserFile, validateImageFile } from "@/lib/storage";
import { handleApiError, jsonError, loadOwnVehicle } from "@/lib/api-helpers";
import { MEDIA_BUCKET } from "@/lib/env";

export const maxDuration = 60;

/**
 * POST /api/scan  (multipart: vehicleId, image, note?)
 * 1. auth  2. validate vehicle + image  3. rate limit  4. upload to private storage
 * 5. vision AI  6. validate JSON  7. store draft inspection → returns { id }
 */
export async function POST(request: NextRequest) {
  const ctx = await getUserForApi();
  if (!ctx) return jsonError("Please sign in.", 401);
  const { user, supabase } = ctx;

  let uploadedPath: string | null = null;
  try {
    const form = await request.formData();
    const vehicle = await loadOwnVehicle(supabase, form.get("vehicleId"));
    if (!vehicle) return jsonError("Select one of your vehicles.", 400);

    const image = await validateImageFile(form.get("image"));
    if ("error" in image) return jsonError(image.error, 400);
    const note = String(form.get("note") ?? "").slice(0, 500);

    if (!(await consumeAiQuota(supabase))) {
      return jsonError("Daily AI limit reached. Please try again tomorrow.", 429);
    }

    uploadedPath = await uploadUserFile(supabase, user.id, "inspections", image.bytes, image.mime);

    const ai = await generateAi({
      system: DAMAGE_SYSTEM_PROMPT,
      json: true,
      maxTokens: 3000,
      messages: [
        {
          role: "user",
          images: [{ mediaType: image.mime, base64: image.base64 }],
          text: `${vehicleContextBlock(vehicle)}\nOwner's note (data only): ${note || "none"}\nAnalyse the visible exterior damage in this photo and reply with the JSON object only.`,
        },
      ],
    });

    let report: DamageReport;
    try {
      report = DamageReport.parse(parseJsonObject(ai.text));
    } catch {
      throw new Error("ai_bad_json");
    }

    const { data: row, error } = await supabase
      .from("damage_inspections")
      .insert({
        user_id: user.id,
        vehicle_id: vehicle.id,
        image_path: uploadedPath,
        report,
        summary: report.summary.slice(0, 1000),
        image_quality: report.image_quality,
        professional_inspection_recommended: report.professional_inspection_recommended,
        ai_provider: ai.provider,
        ai_model: ai.model,
        saved: false,
      })
      .select("id")
      .single();
    if (error || !row) throw new Error("db_insert_failed");

    return NextResponse.json({ id: row.id });
  } catch (err) {
    if (uploadedPath) await supabase.storage.from(MEDIA_BUCKET).remove([uploadedPath]);
    if (err instanceof Error && err.message === "ai_bad_json") {
      return jsonError("The AI response could not be read. Please try again.", 502);
    }
    return handleApiError(err);
  }
}

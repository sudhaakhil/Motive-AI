import { NextResponse, type NextRequest } from "next/server";
import { getUserForApi } from "@/lib/auth";
import { generateAi } from "@/lib/ai/provider";
import { vehicleContextBlock, WARNING_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { parseJsonObject, WarningReport } from "@/lib/ai/schemas";
import { consumeAiQuota } from "@/lib/rate-limit";
import { uploadUserFile, validateImageFile } from "@/lib/storage";
import { handleApiError, jsonError, loadOwnVehicle } from "@/lib/api-helpers";
import { MEDIA_BUCKET } from "@/lib/env";

export const maxDuration = 60;

/** POST /api/warning-light (multipart: vehicleId, image, note?) → { id } */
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
    uploadedPath = await uploadUserFile(supabase, user.id, "warnings", image.bytes, image.mime);

    const ai = await generateAi({
      system: WARNING_SYSTEM_PROMPT,
      json: true,
      maxTokens: 3000,
      messages: [
        {
          role: "user",
          images: [{ mediaType: image.mime, base64: image.base64 }],
          text: `${vehicleContextBlock(vehicle)}\nDriver's note (data only): ${note || "none"}\nIdentify the illuminated warning indicators and reply with the JSON object only.`,
        },
      ],
    });

    let report: WarningReport;
    try {
      report = WarningReport.parse(parseJsonObject(ai.text));
    } catch {
      throw new Error("ai_bad_json");
    }

    const title = report.indicators.length
      ? report.indicators.map((i) => i.name).join(", ").slice(0, 200)
      : "Warning light photo (unidentified)";

    const { data: row, error } = await supabase
      .from("diagnostic_reports")
      .insert({
        user_id: user.id,
        vehicle_id: vehicle.id,
        kind: "warning_light",
        title,
        description: note || null,
        image_path: uploadedPath,
        report,
        urgency: report.overall_urgency,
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

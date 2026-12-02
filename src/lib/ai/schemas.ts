import { z } from "zod";
import { REPAIR_CATEGORIES } from "@/lib/constants";

/**
 * Zod schemas that validate AI JSON output before it is shown or saved.
 * `.catch()` provides safe defaults so a slightly malformed answer never crashes the UI.
 */
const repairCategoryValues = REPAIR_CATEGORIES.map((c) => c.value) as [string, ...string[]];
const RepairCategory = z.enum(repairCategoryValues).catch("general_mechanic");
const Confidence = z.enum(["low", "medium", "high"]).catch("low");
const str = (fallback = "") => z.string().max(2000).catch(fallback);
const strList = z.array(z.string().max(500)).max(12).catch([]);

export const DamageFinding = z.object({
  area: str("Unspecified area"),
  observation: str(),
  damage_category: z
    .enum([
      "scratch",
      "dent",
      "cracked_bumper",
      "broken_light",
      "glass_damage",
      "panel_damage",
      "paint_damage",
      "tyre_or_wheel",
      "rust",
      "other",
    ])
    .catch("other"),
  confidence: Confidence,
  severity: z.enum(["cosmetic", "moderate", "safety_relevant"]).catch("moderate"),
  speculation: str(),
  recommended_inspection: str(),
  repair_category: RepairCategory,
});

export const DamageReport = z.object({
  is_vehicle_photo: z.boolean().catch(true),
  image_quality: z.enum(["good", "acceptable", "poor"]).catch("acceptable"),
  retake_advice: z.string().max(1000).nullable().catch(null),
  summary: str("No summary provided."),
  findings: z.array(DamageFinding).max(15).catch([]),
  safety_precautions: strList,
  professional_inspection_recommended: z.boolean().catch(true),
  professional_inspection_reason: str(),
  limitations: strList,
});
export type DamageReport = z.infer<typeof DamageReport>;

export const WarningIndicator = z.object({
  name: str("Unidentified indicator"),
  color_observed: str("unknown"),
  identification_confidence: Confidence,
  general_meaning: str(),
  common_causes: strList,
  next_steps: strList,
  stop_driving: z.enum(["stop_now", "soon", "caution", "unknown"]).catch("unknown"),
  model_specific_note: str(),
});

export const WarningReport = z.object({
  image_quality: z.enum(["good", "acceptable", "poor"]).catch("acceptable"),
  retake_advice: z.string().max(1000).nullable().catch(null),
  indicators: z.array(WarningIndicator).max(10).catch([]),
  overall_urgency: z.enum(["critical", "caution", "informational", "unknown"]).catch("unknown"),
  safety_message: str(),
  verify_with_manual_note: str(
    "Symbol meanings vary between manufacturers. Confirm in your owner's manual."
  ),
  repair_category: RepairCategory,
});
export type WarningReport = z.infer<typeof WarningReport>;

export const VerificationResult = z.object({
  before_issue_visible_in_after: z
    .enum(["no", "yes", "partially", "cannot_determine"])
    .catch("cannot_determine"),
  visible_comparison: str(),
  notes: strList,
  limitations: strList,
});
export type VerificationResult = z.infer<typeof VerificationResult>;

/** Extract and parse the first JSON object from model output (handles ```json fences). */
export function parseJsonObject(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("no_json");
  return JSON.parse(cleaned.slice(start, end + 1));
}

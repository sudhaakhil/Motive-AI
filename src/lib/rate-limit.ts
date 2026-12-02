import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Per-user daily AI request limit, enforced in the database (works across
 * serverless instances). Uses the consume_ai_quota() SQL function.
 */
export async function consumeAiQuota(supabase: SupabaseClient): Promise<boolean> {
  const limit = Number(process.env.AI_DAILY_LIMIT ?? 40) || 40;
  const { data, error } = await supabase.rpc("consume_ai_quota", { p_limit: limit });
  if (error) {
    console.error("[rate-limit] quota check failed:", error.code);
    return false;
  }
  return data === true;
}

/**
 * Central place for reading configuration.
 * Public values (NEXT_PUBLIC_*) are safe in the browser.
 * Everything else must only be read in server code.
 */
function validSupabaseUrl(value: string | undefined) {
  try {
    const url = new URL(value?.trim() ?? "");
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}

export const SUPABASE_URL =
  validSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) ||
  validSupabaseUrl(process.env.NEXT_PUBLIC_MOTIVE_SUPABASE_URL);
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
  "";

export function isSupabaseConfigured() {
  return (
    SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("your-project-ref") &&
    SUPABASE_PUBLISHABLE_KEY.length > 20 &&
    !SUPABASE_PUBLISHABLE_KEY.includes("xxxx")
  );
}

export const MEDIA_BUCKET = "vehicle-media";
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB (matches the bucket limit)
export const MAX_AI_IMAGE_BYTES = 4 * 1024 * 1024; // keep under Vercel's 4.5 MB body limit
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const ALLOWED_DOC_TYPES = [...ALLOWED_IMAGE_TYPES, "application/pdf"] as const;

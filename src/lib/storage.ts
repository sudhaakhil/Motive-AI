import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ALLOWED_DOC_TYPES, ALLOWED_IMAGE_TYPES, MAX_AI_IMAGE_BYTES, MEDIA_BUCKET } from "@/lib/env";

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/** Check the real file signature ("magic bytes"), not just the browser-supplied type. */
export function sniffMime(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  )
    return "image/webp";
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return "application/pdf";
  return null;
}

export type ValidatedImage = { bytes: Uint8Array; mime: string; base64: string };

/** Validate an uploaded image for AI analysis (type + size + signature). */
export async function validateImageFile(file: unknown): Promise<ValidatedImage | { error: string }> {
  if (!(file instanceof File) || file.size === 0) return { error: "Please choose a photo." };
  if (file.size > MAX_AI_IMAGE_BYTES) return { error: "Photo is too large (max 4 MB)." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = sniffMime(bytes);
  if (!mime || !(ALLOWED_IMAGE_TYPES as readonly string[]).includes(mime)) {
    return { error: "Only JPEG, PNG or WebP photos are supported." };
  }
  return { bytes, mime, base64: Buffer.from(bytes).toString("base64") };
}

export async function uploadUserFile(
  supabase: SupabaseClient,
  userId: string,
  folder: "inspections" | "warnings" | "repairs" | "vehicles" | "invoices",
  bytes: Uint8Array,
  mime: string
) {
  const path = `${userId}/${folder}/${crypto.randomUUID()}.${EXT[mime] ?? "bin"}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, bytes, {
    contentType: mime,
    upsert: false,
  });
  if (error) throw new Error("upload_failed");
  return path;
}

/** Paths uploaded directly from the browser must live in the user's own folder. */
export function isOwnPath(userId: string, path: unknown, folder?: string): path is string {
  if (typeof path !== "string" || path.length > 300 || path.includes("..")) return false;
  const prefix = folder ? `${userId}/${folder}/` : `${userId}/`;
  return path.startsWith(prefix);
}

export async function signedUrl(supabase: SupabaseClient, path: string | null | undefined, seconds = 3600) {
  if (!path) return null;
  const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}

export async function signedUrls(supabase: SupabaseClient, paths: string[], seconds = 3600) {
  const clean = paths.filter(Boolean);
  if (clean.length === 0) return {} as Record<string, string>;
  const { data } = await supabase.storage.from(MEDIA_BUCKET).createSignedUrls(clean, seconds);
  const map: Record<string, string> = {};
  for (const item of data ?? []) if (item.path && item.signedUrl) map[item.path] = item.signedUrl;
  return map;
}

export async function downloadAsBase64(supabase: SupabaseClient, path: string) {
  const { data, error } = await supabase.storage.from(MEDIA_BUCKET).download(path);
  if (error || !data) return null;
  const bytes = new Uint8Array(await data.arrayBuffer());
  const mime = sniffMime(bytes);
  if (!mime || mime === "application/pdf") return null;
  return { mediaType: mime, base64: Buffer.from(bytes).toString("base64") };
}

export { ALLOWED_DOC_TYPES };

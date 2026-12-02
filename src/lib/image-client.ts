"use client";

import { createClient } from "@/lib/supabase/client";
import { ALLOWED_DOC_TYPES, ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES, MEDIA_BUCKET } from "@/lib/env";

/**
 * Resize/compress a photo in the browser before upload (phones produce 5–12 MB photos).
 * Output: JPEG, longest side ≤ maxSide. Also strips EXIF metadata such as GPS location.
 */
export async function compressImage(file: File, maxSide = 1600, quality = 0.85): Promise<File> {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
    throw new Error("Only JPEG, PNG or WebP photos are supported.");
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser cannot process images.");
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob: Blob = await new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not compress image."))), "image/jpeg", quality)
  );
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
}

/**
 * Upload a file straight from the browser to the user's private storage folder.
 * Storage RLS policies only allow paths that start with the user's own id.
 */
export async function uploadToMyFolder(file: File, folder: "vehicles" | "invoices" | "repairs") {
  if (!(ALLOWED_DOC_TYPES as readonly string[]).includes(file.type)) {
    throw new Error("Unsupported file type. Use JPEG, PNG, WebP or PDF.");
  }
  if (file.size > MAX_UPLOAD_BYTES) throw new Error("File is too large (max 5 MB).");
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const ext = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1].replace("jpeg", "jpg");
  const path = `${user.id}/${folder}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error("Upload failed. Please try again.");
  return path;
}

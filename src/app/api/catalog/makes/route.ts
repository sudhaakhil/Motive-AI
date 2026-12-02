import { NextResponse } from "next/server";
import { getUserForApi } from "@/lib/auth";
import { getMakes } from "@/lib/catalog";

/** GET /api/catalog/makes → all known makes (curated India list + NHTSA vPIC). */
export async function GET() {
  const ctx = await getUserForApi();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const makes = await getMakes(ctx.supabase);
  return NextResponse.json({ makes });
}

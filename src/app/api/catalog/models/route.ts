import { NextResponse, type NextRequest } from "next/server";
import { getUserForApi } from "@/lib/auth";
import { getModels } from "@/lib/catalog";

/** GET /api/catalog/models?make=Toyota → models for one make. */
export async function GET(request: NextRequest) {
  const ctx = await getUserForApi();
  if (!ctx) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const make = (request.nextUrl.searchParams.get("make") ?? "").trim();
  if (!make || make.length > 60) return NextResponse.json({ error: "Invalid make" }, { status: 400 });
  const models = await getModels(ctx.supabase, make);
  return NextResponse.json({ models });
}

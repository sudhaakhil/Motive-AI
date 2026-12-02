import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

/** The minimal, verified identity the app needs. */
export type SessionUser = { id: string; email: string | undefined };

/**
 * Verifies the session once per request.
 * - getClaims() checks the JWT signature (locally via the project's cached JWKS when
 *   asymmetric signing keys are enabled, otherwise via Supabase Auth). It is the
 *   check Supabase recommends for server code; getSession() alone is never trusted.
 * - React cache() makes the layout, page and any nested component share one result
 *   within a single request. It is per-request memoisation, never shared across users.
 */
const getSession = cache(async () => {
  if (!isSupabaseConfigured()) return { user: null, supabase: null };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { user: null, supabase };
  const user: SessionUser = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : undefined };
  return { user, supabase };
});

/**
 * Data Access Layer entry point.
 * Returns the verified user and a Supabase client acting as that user.
 * Redirects to /login when signed out (or /setup when Supabase is not configured).
 */
export async function requireUser() {
  if (!isSupabaseConfigured()) redirect("/setup");
  const { user, supabase } = await getSession();
  if (!user || !supabase) redirect("/login");
  return { user, supabase };
}

/** Returns the verified user or null, without redirecting. */
export async function getOptionalUser() {
  const { user, supabase } = await getSession();
  return user && supabase ? { user, supabase } : null;
}

/** For Route Handlers: returns null instead of redirecting. */
export async function getUserForApi() {
  return getOptionalUser();
}

export type AuthedContext = Awaited<ReturnType<typeof requireUser>>;

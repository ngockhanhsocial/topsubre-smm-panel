import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

export function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

export function adminClient() {
  return createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
}

/**
 * Resolve the calling user from the Authorization: Bearer <jwt> header.
 * Returns null if no token or invalid.
 */
export async function getCallerUser(req: Request) {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const sb = adminClient();
  const { data, error } = await sb.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

/** Requires authenticated user. Returns user or a 401 Response. */
export async function requireUser(req: Request) {
  const user = await getCallerUser(req);
  if (!user) return { user: null, error: jsonResponse({ error: "Unauthorized" }, 401) };
  return { user, error: null as Response | null };
}

/** Requires authenticated admin. Returns user or 401/403 Response. */
export async function requireAdmin(req: Request) {
  const user = await getCallerUser(req);
  if (!user) return { user: null, error: jsonResponse({ error: "Unauthorized" }, 401) };
  const sb = adminClient();
  const { data: isAdmin } = await sb.rpc("has_role", { _user_id: user.id, _role: "admin" });
  if (!isAdmin) return { user: null, error: jsonResponse({ error: "Forbidden" }, 403) };
  return { user, error: null as Response | null };
}

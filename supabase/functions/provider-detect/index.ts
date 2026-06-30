// Auto-detect SMM panel API v2 endpoint compatibility.
// Tries three calling conventions used by 99% of SMM panels (CMSNT, Perfect Panel, JustAnotherPanel, etc.)
// and returns the first that succeeds along with balance + service count.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

type CallMode = "form" | "json" | "get";

async function call(apiUrl: string, apiKey: string, params: Record<string, string>, mode: CallMode) {
  try {
    const merged = { key: apiKey, ...params };
    let res: Response;
    if (mode === "form") {
      res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(merged).toString(),
      });
    } else if (mode === "json") {
      res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(merged),
      });
    } else {
      const u = new URL(apiUrl);
      Object.entries(merged).forEach(([k, v]) => u.searchParams.set(k, v));
      res = await fetch(u.toString(), { method: "GET" });
    }
    if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    const text = await res.text();
    let data: any;
    try { data = JSON.parse(text); } catch { return { ok: false, error: "Not JSON", raw: text.slice(0, 200) }; }
    if (data?.error) return { ok: false, error: String(data.error), data };
    return { ok: true, data };
  } catch (e: any) {
    return { ok: false, error: e?.message || "fetch failed" };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    // Auth: admin only
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);
    const token = authHeader.slice(7);
    const { data: userData } = await admin.auth.getUser(token);
    if (!userData?.user) return json({ error: "Unauthorized" }, 401);
    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: userData.user.id, _role: "admin" });
    if (!isAdmin) return json({ error: "Forbidden" }, 403);

    const body = await req.json().catch(() => ({}));
    const apiUrl = String(body.api_url || "").trim();
    const apiKey = String(body.api_key || "").trim();
    if (!apiUrl || !apiKey) return json({ error: "api_url & api_key required" }, 400);

    const modes: CallMode[] = ["form", "json", "get"];
    const attempts: any[] = [];
    let chosen: CallMode | null = null;
    let balanceData: any = null;

    for (const mode of modes) {
      const r = await call(apiUrl, apiKey, { action: "balance" }, mode);
      attempts.push({ mode, ok: r.ok, error: r.error });
      if (r.ok && (r.data?.balance !== undefined || r.data?.funds !== undefined)) {
        chosen = mode;
        balanceData = r.data;
        break;
      }
    }

    if (!chosen) {
      return json({
        ok: false,
        error: "Không nhận diện được API. Kiểm tra lại URL/Key (cần chuẩn SMM Panel API v2).",
        attempts,
      });
    }

    // Count services
    let serviceCount = 0;
    try {
      const svc = await call(apiUrl, apiKey, { action: "services" }, chosen);
      if (svc.ok && Array.isArray(svc.data)) serviceCount = svc.data.length;
    } catch { /* ignore */ }

    const apiTypeMap: Record<CallMode, string> = {
      form: "smm_v2_form",
      json: "smm_v2_json",
      get: "smm_v2_get",
    };

    return json({
      ok: true,
      api_type: apiTypeMap[chosen],
      api_version: "v2",
      balance: balanceData?.balance ?? balanceData?.funds ?? null,
      currency: balanceData?.currency ?? null,
      service_count: serviceCount,
      attempts,
    });
  } catch (e: any) {
    return json({ error: e?.message || "Internal error" }, 500);
  }
});

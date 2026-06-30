import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function callProvider(apiUrl: string, apiKey: string, params: Record<string, string>) {
  const body = new URLSearchParams({ key: apiKey, ...params });
  const res = await fetch(apiUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  return res.json();
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // Auth: cron secret OR admin user
    const cronSecret = Deno.env.get("CRON_SECRET");
    const providedCron = req.headers.get("x-cron-secret");
    let authorized = !!(cronSecret && providedCron && providedCron === cronSecret);
    if (!authorized) {
      const authHeader = req.headers.get("Authorization");
      if (authHeader?.startsWith("Bearer ")) {
        const token = authHeader.slice(7);
        const userClient = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
          global: { headers: { Authorization: authHeader } },
        });
        const { data: userData } = await userClient.auth.getUser(token);
        if (userData?.user) {
          const { data: roleData } = await supabase
            .from("user_roles").select("role").eq("user_id", userData.user.id).eq("role", "admin").maybeSingle();
          if (roleData) authorized = true;
        }
      }
    }
    if (!authorized) return jsonResponse({ error: "Unauthorized" }, 401);

    const { order_id } = await req.json();
    if (!order_id) return jsonResponse({ error: "Missing order_id" }, 400);

    const { data: order } = await supabase
      .from("orders")
      .select("*, services(id, provider_id, provider_service_id, order_mode)")
      .eq("id", order_id)
      .single();

    if (!order) return jsonResponse({ error: "Order not found" }, 404);
    if (order.services?.order_mode !== "auto") return jsonResponse({ skipped: true, reason: "Manual order" });
    if (order.provider_order_id) return jsonResponse({ skipped: true, reason: "Already placed" });

    // Resolve provider: prefer service_server_id when set, else service default
    let providerId: string | null = order.services?.provider_id || null;
    let providerServiceId: string | null = order.services?.provider_service_id || null;
    let serverRow: any = null;

    if ((order as any).service_server_id) {
      const { data: srv } = await supabase
        .from("service_servers")
        .select("provider_id, provider_service_id, status, is_active")
        .eq("id", (order as any).service_server_id)
        .maybeSingle();
      serverRow = srv;
      if (srv?.provider_id) providerId = srv.provider_id;
      if (srv?.provider_service_id) providerServiceId = srv.provider_service_id;
      if (srv && (!srv.is_active || srv.status === "paused" || srv.status === "maintenance")) {
        await supabase.from("orders").update({
          status: "processing",
          admin_note: `Server unavailable (${srv.status})`,
        }).eq("id", order_id);
        return jsonResponse({ skipped: true, reason: "Server unavailable" });
      }
    }

    if (!providerId || !providerServiceId) {
      await supabase.from("orders").update({ status: "processing" }).eq("id", order_id);
      return jsonResponse({ skipped: true, reason: "No provider" });
    }

    const { data: provider } = await supabase
      .from("api_providers")
      .select("api_url, api_key, currency_rate")
      .eq("id", providerId)
      .eq("is_active", true)
      .single();

    if (!provider) {
      await supabase.from("orders").update({ status: "processing" }).eq("id", order_id);
      return jsonResponse({ error: "Provider not found" }, 404);
    }

    // Build provider API params
    const params: Record<string, string> = {
      action: "add",
      service: providerServiceId,
      link: order.link,
      quantity: String(order.quantity),
    };
    if (order.drip_feed && order.drip_feed_runs > 1) {
      params.runs = String(order.drip_feed_runs);
      params.interval = String(order.drip_feed_interval || 60);
    }
    if (order.reaction) params.reaction = order.reaction;

    const result = await callProvider(provider.api_url, provider.api_key, params);

    if (result.error) {
      await supabase.from("orders").update({
        status: "processing",
        admin_note: `Provider error: ${result.error}`,
      }).eq("id", order_id);
      return jsonResponse({ error: result.error }, 400);
    }

    const providerOrderId = result.order ? String(result.order) : null;
    if (!providerOrderId) {
      await supabase.from("orders").update({
        status: "processing",
        admin_note: `No order ID returned: ${JSON.stringify(result).substring(0, 200)}`,
      }).eq("id", order_id);
      return jsonResponse({ error: "No order ID from provider" }, 500);
    }

    // Update order with provider data
    const updateData: Record<string, unknown> = {
      provider_order_id: providerOrderId,
      status: "processing",
    };

    // Immediately fetch status to get start_count from provider
    try {
      const statusResult = await callProvider(provider.api_url, provider.api_key, {
        action: "status",
        order: providerOrderId,
      });

      if (statusResult && !statusResult.error) {
        if (statusResult.start_count !== undefined) {
          updateData.start_count = parseInt(statusResult.start_count) || 0;
        }
        if (statusResult.remains !== undefined) {
          updateData.remains = parseInt(statusResult.remains) || 0;
        }
        // Sync provider charge if available
        if (statusResult.charge !== undefined) {
          const provCharge = parseFloat(statusResult.charge);
          if (!isNaN(provCharge)) {
            const localCost = provCharge * (provider.currency_rate || 1);
            await supabase.from("services").update({ cost_price: Math.ceil(localCost) }).eq("id", order.services.id);
          }
        }
      }
    } catch {
      // Status fetch failed, will be picked up by order-status-sync later
    }

    await supabase.from("orders").update(updateData).eq("id", order_id);

    return jsonResponse({
      success: true,
      order_id,
      provider_order_id: providerOrderId,
      start_count: updateData.start_count ?? null,
    });
  } catch (err: any) {
    return jsonResponse({ error: err.message }, 500);
  }
});

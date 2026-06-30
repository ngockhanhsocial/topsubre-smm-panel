import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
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
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Auth: cron secret OR admin user
    const cronSecret = Deno.env.get("CRON_SECRET");
    const providedCron = req.headers.get("x-cron-secret");
    let authorized = !!(cronSecret && providedCron && providedCron === cronSecret);
    if (!authorized) {
      const internalCron = req.headers.get("x-internal-cron-secret");
      if (internalCron) {
        const { data: internalSecret } = await supabase
          .from("site_settings")
          .select("value")
          .eq("key", "internal_cron_secret")
          .maybeSingle();
        authorized = !!internalSecret?.value && internalSecret.value === internalCron;
      }
    }
    if (!authorized) {
      const authHeader = req.headers.get("Authorization");
      if (authHeader?.startsWith("Bearer ")) {
        const token = authHeader.slice(7);
        const anon = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
        const { data: userData } = await anon.auth.getUser(token);
        if (userData?.user) {
          const { data: roleData } = await supabase.from("user_roles").select("role")
            .eq("user_id", userData.user.id).eq("role", "admin").maybeSingle();
          if (roleData) authorized = true;
        }
      }
    }
    if (!authorized) return jsonResponse({ error: "Unauthorized" }, 401);


    // Check if auto order status sync is enabled
    const { data: settingsData } = await supabase.from("site_settings").select("key, value");
    const cfg: Record<string, string> = {};
    (settingsData || []).forEach((s: any) => { cfg[s.key] = s.value; });

    const enabled = cfg.auto_order_status_sync !== "false";
    if (!enabled) {
      return jsonResponse({ skipped: true, reason: "Auto order status sync is disabled" });
    }

    const autoRefundPartial = cfg.auto_refund_partial === "true";
    const autoRefundCancelled = cfg.auto_refund_cancelled !== "false";
    const batchSize = Math.min(parseInt(cfg.order_status_batch_size || "200"), 500);

    // Get active orders that have provider_order_id
    const { data: orders, error: ordersErr } = await supabase
      .from("orders")
      .select("id, user_id, charge, quantity, remains, start_count, status, provider_order_id, service_id, service_server_id, created_at")
      .not("provider_order_id", "is", null)
      .in("status", ["processing", "pending", "in progress"])
      .order("created_at", { ascending: true })
      .limit(batchSize);

    if (ordersErr || !orders || orders.length === 0) {
      await saveLastRun(supabase, 0, 0, 0, 0, 0);
      return jsonResponse({ success: true, total: 0, updated: 0, refunded: 0, errors: 0, data_synced: 0 });
    }

    // Group orders by provider for batch status check
    const serviceIds = [...new Set(orders.map(o => o.service_id).filter(Boolean))];
    const { data: services } = await supabase
      .from("services")
      .select("id, provider_id, cost_price")
      .in("id", serviceIds);
    const serverIds = [...new Set(orders.map(o => o.service_server_id).filter(Boolean))];
    const { data: servers } = serverIds.length > 0
      ? await supabase
        .from("service_servers")
        .select("id, provider_id, cost_price")
        .in("id", serverIds)
      : { data: [] };

    const svcMap = new Map<string, { provider_id: string; cost_price: number }>();
    (services || []).forEach(s => { if (s.provider_id) svcMap.set(s.id, { provider_id: s.provider_id, cost_price: s.cost_price || 0 }); });
    const serverMap = new Map<string, { provider_id: string; cost_price: number }>();
    (servers || []).forEach(s => { if (s.provider_id) serverMap.set(s.id, { provider_id: s.provider_id, cost_price: s.cost_price || 0 }); });

    // Get unique providers with currency_rate for cost calculation
    const providerIds = [...new Set([...svcMap.values(), ...serverMap.values()].map(v => v.provider_id))];
    const { data: providers } = await supabase
      .from("api_providers")
      .select("id, api_url, api_key, currency_rate")
      .in("id", providerIds)
      .eq("is_active", true);

    const providerMap = new Map<string, { api_url: string; api_key: string; currency_rate: number }>();
    (providers || []).forEach(p => providerMap.set(p.id, { api_url: p.api_url, api_key: p.api_key, currency_rate: p.currency_rate || 1 }));

    let updated = 0;
    let refunded = 0;
    let errors = 0;
    let dataSynced = 0;

    // Group orders by provider
    const ordersByProvider = new Map<string, typeof orders>();
    for (const order of orders) {
      const serverInfo = order.service_server_id ? serverMap.get(order.service_server_id) : null;
      const svcInfo = serverInfo || svcMap.get(order.service_id || "");
      if (!svcInfo || !providerMap.has(svcInfo.provider_id)) continue;
      const pid = svcInfo.provider_id;
      if (!ordersByProvider.has(pid)) ordersByProvider.set(pid, []);
      ordersByProvider.get(pid)!.push(order);
    }

    for (const [providerId, provOrders] of ordersByProvider) {
      const provider = providerMap.get(providerId)!;

      // Process in chunks of 100
      for (let i = 0; i < provOrders.length; i += 100) {
        const chunk = provOrders.slice(i, i + 100);
        const chunkIds = chunk.map(o => o.provider_order_id!);

        let statusResults: Record<string, any> = {};
        let usedBatch = false;

        // Try batch status first (multi_status API)
        try {
          const result = await callProvider(provider.api_url, provider.api_key, {
            action: "status",
            orders: chunkIds.join(","),
          });

          if (result && typeof result === "object" && !result.error) {
            statusResults = result;
            usedBatch = true;
          }
        } catch { /* batch failed, will fallback */ }

        // Fallback: fetch individually
        if (!usedBatch) {
          for (const order of chunk) {
            try {
              const singleResult = await callProvider(provider.api_url, provider.api_key, {
                action: "status",
                order: order.provider_order_id!,
              });
              if (singleResult && !singleResult.error && singleResult.status) {
                statusResults[order.provider_order_id!] = singleResult;
              }
            } catch {
              errors++;
            }
          }
        }

        // Process results for each order in chunk
        for (const order of chunk) {
          const provData = statusResults[order.provider_order_id!];
          if (!provData) continue;

          const newStatus = normalizeStatus(provData.status);
          const updateData: Record<string, unknown> = {};
          let hasChanges = false;

          // --- Status change ---
          if (newStatus && newStatus !== order.status) {
            updateData.status = newStatus;
            hasChanges = true;
          }

          // --- start_count from provider ---
          const provStartCount = provData.start_count !== undefined ? parseInt(provData.start_count) : null;
          if (provStartCount !== null && !isNaN(provStartCount) && provStartCount !== order.start_count) {
            updateData.start_count = provStartCount;
            hasChanges = true;
            dataSynced++;
          }

          // --- remains from provider ---
          const provRemains = provData.remains !== undefined ? parseInt(provData.remains) : null;
          if (provRemains !== null && !isNaN(provRemains) && provRemains !== order.remains) {
            updateData.remains = provRemains;
            hasChanges = true;
            dataSynced++;
          }

          // --- charge (cost from provider in their currency) ---
          const provCharge = provData.charge !== undefined ? parseFloat(provData.charge) : null;
          if (provCharge !== null && !isNaN(provCharge)) {
            // Save the provider's raw charge as cost_price on the service for reference
            // Convert to local currency using provider's currency_rate
            const localCost = provCharge * provider.currency_rate;
            const serverInfo = order.service_server_id ? serverMap.get(order.service_server_id) : null;
            const svcInfo = serverInfo || svcMap.get(order.service_id || "");
            if (svcInfo && Math.abs(localCost - svcInfo.cost_price) > 0.01) {
              if (serverInfo && order.service_server_id) {
                await supabase.from("service_servers").update({ cost_price: Math.ceil(localCost) }).eq("id", order.service_server_id);
              }
              await supabase.from("services").update({ cost_price: Math.ceil(localCost) }).eq("id", order.service_id);
              dataSynced++;
            }
          }

          if (!hasChanges) continue;

          await supabase.from("orders").update(updateData).eq("id", order.id);
          if (updateData.status) updated++;

          // --- Auto-refund logic ---
          const finalStatus = (updateData.status as string) || order.status;
          const finalRemains = (updateData.remains as number) ?? order.remains;

          if (finalStatus === "cancelled" && updateData.status && autoRefundCancelled) {
            await processRefund(supabase, order, order.charge);
            refunded++;
          } else if (finalStatus === "partial" && updateData.status && autoRefundPartial && finalRemains !== null && finalRemains !== undefined) {
            const delivered = order.quantity - finalRemains;
            const refundRatio = order.quantity > 0 ? (order.quantity - delivered) / order.quantity : 0;
            const refundAmount = Math.floor(order.charge * refundRatio);
            if (refundAmount > 0) {
              await processRefund(supabase, order, refundAmount);
              refunded++;
            }
          }
        }
      }
    }

    await saveLastRun(supabase, orders.length, updated, refunded, errors, dataSynced);

    return jsonResponse({
      success: true,
      total: orders.length,
      updated,
      refunded,
      errors,
      data_synced: dataSynced,
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
});

function normalizeStatus(status: string): string | null {
  if (!status) return null;
  const s = status.toLowerCase().trim();
  const map: Record<string, string> = {
    "completed": "completed",
    "complete": "completed",
    "partial": "partial",
    "cancelled": "cancelled",
    "canceled": "cancelled",
    "refunded": "cancelled",
    "processing": "processing",
    "in progress": "processing",
    "inprogress": "processing",
    "pending": "pending",
    "error": "cancelled",
    "fail": "cancelled",
    "failed": "cancelled",
  };
  return map[s] || s;
}

async function processRefund(supabase: any, order: any, refundAmount: number) {
  if (refundAmount <= 0) return;

  const { data: profile } = await supabase
    .from("profiles")
    .select("balance")
    .eq("user_id", order.user_id)
    .single();

  if (!profile) return;

  const newBalance = profile.balance + refundAmount;
  await supabase.from("profiles").update({ balance: newBalance }).eq("user_id", order.user_id);

  await supabase.from("transactions").insert({
    user_id: order.user_id,
    type: "refund",
    amount: refundAmount,
    balance_before: profile.balance,
    balance_after: newBalance,
    status: "completed",
    description: `Hoàn tiền tự động đơn #${order.id.substring(0, 8)} (${order.status === "partial" ? "partial" : "cancelled"})`,
  });

  const formatVND = (n: number) => new Intl.NumberFormat("vi-VN").format(n);
  await supabase.from("notifications").insert({
    user_id: order.user_id,
    title: "Hoàn tiền tự động 💰",
    message: `Đơn #${order.id.substring(0, 8)} đã được hoàn ${formatVND(refundAmount)}₫ do trạng thái: ${order.status === "partial" ? "Hoàn thành một phần" : "Đã hủy"}`,
    type: "success",
    metadata: { order_id: order.id, refund_amount: refundAmount },
  });
}

async function saveLastRun(supabase: any, total: number, updated: number, refunded: number, errors: number, dataSynced: number) {
  const now = new Date().toISOString();
  await supabase.from("site_settings").upsert(
    { key: "order_status_sync_last_run", value: now },
    { onConflict: "key" }
  );
  await supabase.from("site_settings").upsert(
    { key: "order_status_sync_last_result", value: JSON.stringify({ total, updated, refunded, errors, data_synced: dataSynced, timestamp: now }) },
    { onConflict: "key" }
  );
}

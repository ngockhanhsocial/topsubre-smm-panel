import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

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
    if (!authorized) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }


    // Find orders that are scheduled and their time has arrived
    const now = new Date().toISOString();
    const { data: scheduledOrders, error: fetchErr } = await supabase
      .from("orders")
      .select("*, services(*, categories(platform_id))")
      .eq("status", "scheduled")
      .not("scheduled_at", "is", null)
      .lte("scheduled_at", now)
      .order("scheduled_at")
      .limit(50);

    if (fetchErr) {
      return new Response(JSON.stringify({ error: fetchErr.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!scheduledOrders || scheduledOrders.length === 0) {
      return new Response(JSON.stringify({ success: true, processed: 0, message: "No scheduled orders to process" }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check accept_order_on_api_error setting
    const { data: acceptSetting } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "accept_order_on_api_error")
      .single();
    const acceptOnApiError = acceptSetting?.value === "true";

    let processed = 0;
    let failed = 0;
    const results: { orderId: string; status: string; error?: string }[] = [];

    for (const order of scheduledOrders) {
      const service = order.services;
      if (!service) {
        // Service deleted, cancel order and refund
        const { data: profile } = await supabase
          .from("profiles")
          .select("balance")
          .eq("user_id", order.user_id)
          .single();
        
        if (profile) {
          await supabase.from("profiles").update({ balance: profile.balance + order.charge }).eq("user_id", order.user_id);
          await supabase.from("transactions").insert({
            user_id: order.user_id,
            type: "refund",
            amount: order.charge,
            balance_before: profile.balance,
            balance_after: profile.balance + order.charge,
            status: "completed",
            description: `Hoàn tiền đơn lịch #${order.id.substring(0, 8)} - Dịch vụ không tồn tại`,
          });
        }
        await supabase.from("orders").update({ status: "cancelled" }).eq("id", order.id);
        results.push({ orderId: order.id, status: "cancelled", error: "Service not found" });
        failed++;
        continue;
      }

      // Update status to pending first
      await supabase.from("orders").update({ status: "pending" }).eq("id", order.id);

      // Auto-forward to provider if configured
      const orderMode = service.order_mode || "auto";
      let providerId = service.provider_id;
      let providerServiceId = service.provider_service_id;
      if (order.service_server_id) {
        const { data: server } = await supabase
          .from("service_servers")
          .select("provider_id, provider_service_id, status, is_active")
          .eq("id", order.service_server_id)
          .maybeSingle();
        if (server && (!server.is_active || server.status === "paused" || server.status === "maintenance")) {
          results.push({ orderId: order.id, status: "pending", error: `Server unavailable (${server.status})` });
          processed++;
          continue;
        }
        providerId = server?.provider_id || providerId;
        providerServiceId = server?.provider_service_id || providerServiceId;
      }

      if (orderMode === "auto" && providerId && providerServiceId) {
        try {
          const { data: provider } = await supabase
            .from("api_providers")
            .select("api_url, api_key")
            .eq("id", providerId)
            .eq("is_active", true)
            .single();

          if (provider) {
            const provBody = new URLSearchParams({
              key: provider.api_key,
              action: "add",
              service: providerServiceId,
              link: order.link,
              quantity: String(order.quantity),
            });

            // Add reaction if present
            if (order.reaction) {
              provBody.set("reaction", order.reaction);
            }

            const provRes = await fetch(provider.api_url, {
              method: "POST",
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: provBody.toString(),
            });
            const provResult = await provRes.json();

            if (provResult.order) {
              await supabase.from("orders").update({
                provider_order_id: String(provResult.order),
                status: "processing",
              }).eq("id", order.id);
              results.push({ orderId: order.id, status: "processing" });
              processed++;
            } else if (provResult.error && !acceptOnApiError) {
              // Refund
              const { data: profile } = await supabase
                .from("profiles")
                .select("balance")
                .eq("user_id", order.user_id)
                .single();
              if (profile) {
                await supabase.from("profiles").update({ balance: profile.balance + order.charge }).eq("user_id", order.user_id);
                await supabase.from("transactions").insert({
                  user_id: order.user_id,
                  type: "refund",
                  amount: order.charge,
                  balance_before: profile.balance,
                  balance_after: profile.balance + order.charge,
                  status: "completed",
                  description: `Hoàn tiền đơn lịch #${order.id.substring(0, 8)} - Lỗi API`,
                });
              }
              await supabase.from("orders").update({ status: "cancelled" }).eq("id", order.id);
              results.push({ orderId: order.id, status: "cancelled", error: provResult.error });
              failed++;
            } else {
              // Accept even with error
              results.push({ orderId: order.id, status: "pending" });
              processed++;
            }
          } else {
            results.push({ orderId: order.id, status: "pending" });
            processed++;
          }
        } catch (err) {
          if (!acceptOnApiError) {
            const { data: profile } = await supabase
              .from("profiles")
              .select("balance")
              .eq("user_id", order.user_id)
              .single();
            if (profile) {
              await supabase.from("profiles").update({ balance: profile.balance + order.charge }).eq("user_id", order.user_id);
            }
            await supabase.from("orders").update({ status: "cancelled" }).eq("id", order.id);
            results.push({ orderId: order.id, status: "cancelled", error: "Provider connection failed" });
            failed++;
          } else {
            results.push({ orderId: order.id, status: "pending" });
            processed++;
          }
        }
      } else {
        // Manual mode - stays pending
        results.push({ orderId: order.id, status: "pending" });
        processed++;
      }
    }

    await supabase.from("site_settings").upsert(
      { key: "scheduled_orders_last_run", value: new Date().toISOString() },
      { onConflict: "key" }
    );

    return new Response(JSON.stringify({
      success: true,
      total: scheduledOrders.length,
      processed,
      failed,
      results,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

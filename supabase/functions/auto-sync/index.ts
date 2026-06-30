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


    // Check if auto-sync is enabled
    const { data: settingsData } = await supabase.from("site_settings").select("key, value");
    const cfg: Record<string, string> = {};
    (settingsData || []).forEach((s: any) => { cfg[s.key] = s.value; });

    const autoSyncEnabled = cfg.auto_sync_enabled === "true";
    const autoSyncPrices = cfg.auto_sync_prices !== "false"; // default true
    const autoSyncStatus = cfg.auto_sync_status !== "false"; // default true

    if (!autoSyncEnabled) {
      return jsonResponse({ skipped: true, reason: "Auto-sync is disabled" });
    }

    // Get all active providers
    const { data: providers } = await supabase
      .from("api_providers")
      .select("*")
      .eq("is_active", true);

    if (!providers || providers.length === 0) {
      return jsonResponse({ skipped: true, reason: "No active providers" });
    }

    const globalCurrencyRate = parseFloat(cfg.currency_rate) || 1;
    const globalPricingMode = cfg.pricing_mode || "per_1000";

    const results: any[] = [];

    for (const provider of providers) {
      const providerResult: any = {
        provider_id: provider.id,
        provider_name: provider.name,
        prices_updated: 0,
        status_updated: 0,
        errors: [] as string[],
      };

      try {
        // Fetch services from provider
        const providerServices = await callProvider(provider.api_url, provider.api_key, { action: "services" });

        if (!Array.isArray(providerServices)) {
          providerResult.errors.push("Invalid response from provider");
          results.push(providerResult);
          continue;
        }

        const markupPercent = parseFloat(provider.markup_retail || provider.markup_percent) || 0;

        // Build a map of provider services for quick lookup
        const provSvcMap = new Map<string, any>();
        for (const svc of providerServices) {
          provSvcMap.set(String(svc.service), svc);
        }

        // Get all local services linked to this provider
        const { data: localServices } = await supabase
          .from("services")
          .select("id, provider_service_id, price_per_1000, min_quantity, max_quantity, server_status, is_active")
          .eq("provider_id", provider.id);

        if (!localServices) continue;

        for (const local of localServices) {
          if (!local.provider_service_id) continue;

          const provSvc = provSvcMap.get(local.provider_service_id);

          // === STATUS SYNC ===
          if (autoSyncStatus && (provider.auto_sync_services !== false)) {
            if (!provSvc) {
              // Service no longer exists at provider → mark inactive
              if (local.server_status !== "offline" || local.is_active) {
                await supabase.from("services").update({
                  server_status: "offline",
                  server_status_color: "#ef4444",
                }).eq("id", local.id);
                providerResult.status_updated++;
              }
            } else {
              // Service exists at provider → mark active
              // Check provider status field if available
              const provStatus = (provSvc.status || "").toLowerCase();
              let newStatus = "active";
              let newStatusColor: string | null = null;

              if (provStatus === "disabled" || provStatus === "inactive" || provStatus === "off") {
                newStatus = "offline";
                newStatusColor = "#ef4444";
              } else if (provStatus === "maintenance" || provStatus === "paused") {
                newStatus = "maintenance";
                newStatusColor = "#f59e0b";
              } else {
                newStatus = "active";
                newStatusColor = null;
              }

              if (local.server_status !== newStatus) {
                await supabase.from("services").update({
                  server_status: newStatus,
                  server_status_color: newStatusColor,
                }).eq("id", local.id);
                providerResult.status_updated++;
              }
            }
          }

          // === PRICE SYNC ===
          if (autoSyncPrices && (provider.auto_sync_prices !== false) && provSvc) {
            const currencyRate = parseFloat(provider.currency_rate) || globalCurrencyRate;
            const pricingMode = provider.pricing_mode || globalPricingMode;
            const rawRate = parseFloat(provSvc.rate) || 0;
            let sellingPrice = rawRate * currencyRate * (1 + markupPercent / 100);
            if (pricingMode === "per_1") sellingPrice = sellingPrice / 1000;
            const newPrice = pricingMode === "per_1000" ? Math.ceil(sellingPrice) : Math.ceil(sellingPrice * 1000);

            // Auto-sync names if enabled
            const nameUpdate: Record<string, any> = {};
            if (provider.auto_sync_names && provSvc.name) {
              let cleanName = String(provSvc.name);
              if (provider.filter_html !== false) {
                cleanName = cleanName.replace(/<[^>]*>/g, '').trim();
              }
              if (cleanName) nameUpdate.name = cleanName;
              if (provSvc.description) {
                let cleanDesc = String(provSvc.description);
                if (provider.filter_html !== false) {
                  cleanDesc = cleanDesc.replace(/<[^>]*>/g, '').trim();
                }
                nameUpdate.description = cleanDesc;
              }
            }
            const newMin = parseInt(provSvc.min) || 10;
            const newMax = parseInt(provSvc.max) || 100000;

            if (local.price_per_1000 !== newPrice || local.min_quantity !== newMin || local.max_quantity !== newMax || Object.keys(nameUpdate).length > 0) {
              await supabase.from("services").update({
                price_per_1000: newPrice,
                min_quantity: newMin,
                max_quantity: newMax,
                ...nameUpdate,
              }).eq("id", local.id);
              providerResult.prices_updated++;
            }
          }
        }

        // Sync commercial multi-server rows that are linked directly to this provider
        const { data: localServers } = await supabase
          .from("service_servers")
          .select("id, provider_service_id, price_per_1000, cost_price, min_quantity, max_quantity, status, is_active")
          .eq("provider_id", provider.id);

        for (const server of localServers || []) {
          if (!server.provider_service_id) continue;
          const provSvc = provSvcMap.get(String(server.provider_service_id));

          if (autoSyncStatus && provider.auto_sync_services !== false) {
            let nextStatus = server.status;
            if (!provSvc) {
              nextStatus = "paused";
            } else {
              const provStatus = String(provSvc.status || "").toLowerCase();
              nextStatus = provStatus === "maintenance" ? "maintenance"
                : ["disabled", "inactive", "off", "paused"].includes(provStatus) ? "paused"
                : "active";
            }
            if (server.status !== nextStatus) {
              await supabase.from("service_servers").update({ status: nextStatus }).eq("id", server.id);
              providerResult.status_updated++;
            }
          }

          if (autoSyncPrices && provider.auto_sync_prices !== false && provSvc) {
            const currencyRate = parseFloat(provider.currency_rate) || globalCurrencyRate;
            const pricingMode = provider.pricing_mode || globalPricingMode;
            const rawRate = parseFloat(provSvc.rate) || 0;
            const costPrice = Math.ceil(rawRate * currencyRate);
            let sellingPrice = rawRate * currencyRate * (1 + markupPercent / 100);
            if (pricingMode === "per_1") sellingPrice = sellingPrice / 1000;
            const newPrice = pricingMode === "per_1000" ? Math.ceil(sellingPrice) : Math.ceil(sellingPrice * 1000);
            const newMin = parseInt(provSvc.min) || 10;
            const newMax = parseInt(provSvc.max) || 100000;

            if (server.price_per_1000 !== newPrice || server.cost_price !== costPrice || server.min_quantity !== newMin || server.max_quantity !== newMax) {
              await supabase.from("service_servers").update({
                price_per_1000: newPrice,
                cost_price: costPrice,
                min_quantity: newMin,
                max_quantity: newMax,
              }).eq("id", server.id);
              providerResult.prices_updated++;
            }
          }
        }
      } catch (e) {
        providerResult.errors.push(e.message || "Unknown error");
      }

      results.push(providerResult);
    }

    // Log the sync event
    const totalPrices = results.reduce((s, r) => s + r.prices_updated, 0);
    const totalStatus = results.reduce((s, r) => s + r.status_updated, 0);
    const totalErrors = results.reduce((s, r) => s + r.errors.length, 0);

    // Save last sync time
    await supabase.from("site_settings").upsert({ key: "auto_sync_last_run", value: new Date().toISOString() }, { onConflict: "key" });
    await supabase.from("site_settings").upsert({
      key: "auto_sync_last_result",
      value: JSON.stringify({ prices: totalPrices, status: totalStatus, errors: totalErrors, providers: results.length }),
    }, { onConflict: "key" });

    return jsonResponse({
      success: true,
      providers: results.length,
      total_prices_updated: totalPrices,
      total_status_updated: totalStatus,
      total_errors: totalErrors,
      details: results,
    });
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
});

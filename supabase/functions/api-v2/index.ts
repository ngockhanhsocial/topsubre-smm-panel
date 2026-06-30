import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Rate limiting in-memory store (per isolate - good enough for edge functions)
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): { allowed: boolean; remaining: number; retryAfter: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  
  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, retryAfter: 0 };
  }
  
  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0, retryAfter: Math.ceil((entry.resetAt - now) / 1000) };
  }
  
  entry.count++;
  return { allowed: true, remaining: maxRequests - entry.count, retryAfter: 0 };
}

// Call provider API with retry logic
async function callProviderWithRetry(
  apiUrl: string, apiKey: string, params: Record<string, string>,
  maxRetries: number = 2, retryDelayMs: number = 1000
): Promise<any> {
  let lastError: any = null;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const body = new URLSearchParams({ key: apiKey, ...params });
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 30000); // 30s timeout
      
      const res = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      
      const result = await res.json();
      return result;
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        await new Promise(r => setTimeout(r, retryDelayMs * (attempt + 1)));
      }
    }
  }
  throw lastError || new Error("Provider request failed after retries");
}

// Try fallback provider if primary fails
async function tryWithFallback(
  supabase: any,
  service: any,
  params: Record<string, string>,
  maxRetries: number
): Promise<{ result: any; provider: any } | null> {
  // Try primary provider
  if (service.provider_id && service.provider_service_id) {
    const { data: provider } = await supabase
      .from("api_providers")
      .select("id, api_url, api_key")
      .eq("id", service.provider_id)
      .eq("is_active", true)
      .single();

    if (provider) {
      try {
        const result = await callProviderWithRetry(
          provider.api_url, provider.api_key,
          { ...params, service: service.provider_service_id },
          maxRetries
        );
        if (result.order) return { result, provider };
      } catch {
        // Primary failed, try fallback
      }
    }
  }

  // Try fallback provider (check if service has fallback_provider_id)
  // Fallback: find another active provider that has this service
  if (service.provider_id) {
    const { data: altProviders } = await supabase
      .from("api_providers")
      .select("id, api_url, api_key")
      .neq("id", service.provider_id)
      .eq("is_active", true);

    if (altProviders && altProviders.length > 0) {
      // Check if any alt provider has a service mapped
      for (const altProv of altProviders) {
        const { data: altService } = await supabase
          .from("services")
          .select("provider_service_id")
          .eq("provider_id", altProv.id)
          .eq("category_id", service.category_id)
          .eq("is_active", true)
          .ilike("name", `%${service.name.split(' ').slice(0, 3).join(' ')}%`)
          .limit(1)
          .maybeSingle();

        if (altService?.provider_service_id) {
          try {
            const result = await callProviderWithRetry(
              altProv.api_url, altProv.api_key,
              { ...params, service: altService.provider_service_id },
              1 // fewer retries for fallback
            );
            if (result.order) return { result, provider: altProv };
          } catch {
            continue;
          }
        }
      }
    }
  }

  return null;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Parse body - support both JSON and form-urlencoded
    let body: Record<string, string>;
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      body = await req.json();
    } else {
      const text = await req.text();
      body = Object.fromEntries(new URLSearchParams(text));
    }

    const { key, action } = body;

    if (!key) {
      return jsonResponse({ error: "API key is required" }, 401);
    }
    if (!action) {
      return jsonResponse({ error: "Action is required" }, 400);
    }

    // Authenticate user by API key
    const { data: profile, error: profileErr } = await supabase
      .from("profiles")
      .select("user_id, balance, is_banned")
      .eq("api_key", key)
      .single();

    if (profileErr || !profile) {
      return jsonResponse({ error: "Invalid API key" }, 401);
    }

    if (profile.is_banned) {
      return jsonResponse({ error: "Account is banned" }, 403);
    }

    const userId = profile.user_id;

    // Load settings
    const { data: settingsData } = await supabase.from("site_settings").select("key, value");
    const cfg: Record<string, string> = {};
    (settingsData || []).forEach((s: any) => { cfg[s.key] = s.value; });

    // IP Whitelist check
    if (cfg.api_ip_whitelist_enabled === "true") {
      const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
        || req.headers.get("cf-connecting-ip")
        || req.headers.get("x-real-ip")
        || "unknown";

      const { data: whitelist } = await supabase
        .from("api_ip_whitelist")
        .select("ip_address")
        .eq("user_id", userId)
        .eq("is_active", true);

      if (whitelist && whitelist.length > 0) {
        const allowedIps = whitelist.map((w: any) => w.ip_address);
        if (!allowedIps.includes(clientIp)) {
          return jsonResponse({
            error: "IP not whitelisted",
            your_ip: clientIp,
            message: "Add this IP to your whitelist in account settings"
          }, 403);
        }
      }
    }

    // Rate limiting
    const rateLimitPerMinute = parseInt(cfg.api_rate_limit_per_minute || "60");
    const rateCheck = checkRateLimit(`api:${userId}`, rateLimitPerMinute, 60000);
    if (!rateCheck.allowed) {
      return jsonResponse({
        error: "Rate limit exceeded. Please slow down.",
        retry_after: rateCheck.retryAfter,
      }, 429);
    }

    // Provider retry config
    const maxRetries = parseInt(cfg.api_provider_max_retries || "2");
    const enableFallback = cfg.api_enable_fallback_provider === "true";

    // ===== ACTION: services =====
    if (action === "services") {
      const { data: services } = await supabase
        .from("services")
        .select("id, name, category_id, price_per_1000, min_quantity, max_quantity, description, enable_reactions, reaction_mode")
        .eq("is_active", true)
        .order("sort_order");

      const { data: categories } = await supabase
        .from("categories")
        .select("id, name")
        .eq("is_active", true);
      const catMap = new Map((categories || []).map(c => [c.id, c.name]));

      return jsonResponse(
        (services || []).map((s) => ({
          service: s.id,
          name: s.name,
          type: s.enable_reactions ? "Reactions" : "Default",
          category: catMap.get(s.category_id) || s.category_id,
          rate: s.price_per_1000,
          min: s.min_quantity,
          max: s.max_quantity,
          dripfeed: true,
          refill: true,
          cancel: true,
          desc: s.description,
        }))
      );
    }

    // ===== ACTION: balance =====
    if (action === "balance") {
      return jsonResponse({
        balance: profile.balance,
        currency: "VND",
      });
    }

    // ===== ACTION: add (create order) =====
    if (action === "add") {
      const serviceId = body.service;
      const link = body.link;
      const quantity = parseInt(body.quantity, 10);
      const runs = body.runs ? parseInt(body.runs, 10) : undefined;
      const interval = body.interval ? parseInt(body.interval, 10) : undefined;

      if (!serviceId || !link || !quantity) {
        return jsonResponse({ error: "Missing parameters: service, link, quantity" }, 400);
      }

      // Get service info
      const { data: service, error: svcErr } = await supabase
        .from("services")
        .select("*")
        .eq("id", serviceId)
        .eq("is_active", true)
        .single();

      if (svcErr || !service) {
        return jsonResponse({ error: "Service not found" }, 404);
      }

      // Check server status
      if (service.server_status === "offline" || service.server_status === "maintenance") {
        return jsonResponse({ error: `Service is currently ${service.server_status}` }, 400);
      }

      if (quantity < service.min_quantity || quantity > service.max_quantity) {
        return jsonResponse({
          error: `Quantity must be between ${service.min_quantity} and ${service.max_quantity}`,
        }, 400);
      }

      // Calculate charge - drip feed multiplies by runs
      const totalQuantity = runs && runs > 1 ? quantity * runs : quantity;
      const charge = (totalQuantity / 1000) * service.price_per_1000;

      if (profile.balance < charge) {
        return jsonResponse({ error: "Insufficient balance" }, 400);
      }

      // Daily spending limit check
      const dailyLimit = parseFloat(cfg.api_daily_spend_limit || "0");
      if (dailyLimit > 0) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const { data: todayOrders } = await supabase
          .from("orders")
          .select("charge")
          .eq("user_id", userId)
          .gte("created_at", today.toISOString());

        const todaySpent = (todayOrders || []).reduce((s, o) => s + (o.charge || 0), 0);
        if (todaySpent + charge > dailyLimit) {
          return jsonResponse({
            error: `Daily spending limit exceeded. Limit: ${dailyLimit}, Spent today: ${todaySpent}, This order: ${charge}`,
          }, 400);
        }
      }

      // ATOMIC balance deduction — prevents TOCTOU race
      const { data: newBalanceData, error: balErr } = await supabase.rpc(
        "deduct_balance",
        { p_user_id: userId, p_amount: charge },
      );
      if (balErr) {
        const msg = (balErr.message || "").includes("Insufficient")
          ? "Insufficient balance"
          : "Failed to deduct balance";
        return jsonResponse({ error: msg }, 400);
      }
      const newBalance = Number(newBalanceData);

      // Build order data
      const orderData: Record<string, unknown> = {
        user_id: userId,
        service_id: serviceId,
        link,
        quantity,
        charge,
        status: "pending",
      };

      // Drip feed support
      if (runs && runs > 1 && interval) {
        orderData.drip_feed = true;
        orderData.drip_feed_runs = runs;
        orderData.drip_feed_interval = interval;
      }

      // Reaction support
      if (body.reaction) {
        orderData.reaction = body.reaction;
      }

      // Create order
      const { data: order, error: orderErr } = await supabase
        .from("orders")
        .insert(orderData)
        .select("id")
        .single();

      if (orderErr) {
        await supabase.from("profiles").update({ balance: profile.balance }).eq("user_id", userId);
        return jsonResponse({ error: "Failed to create order" }, 500);
      }

      // Create transaction record
      await supabase.from("transactions").insert({
        user_id: userId,
        type: "order",
        amount: charge,
        balance_before: profile.balance,
        balance_after: newBalance,
        status: "completed",
        description: `Order #${order.id} - ${service.name}`,
      });

      // Check accept_order_on_api_error setting
      const acceptOnApiError = cfg.accept_order_on_api_error === "true";

      // Auto-forward to provider if configured and order_mode is auto
      const orderMode = service.order_mode || "auto";
      if (orderMode === "auto" && service.provider_id && service.provider_service_id) {
        try {
          const provParams: Record<string, string> = {
            action: "add",
            link,
            quantity: String(quantity),
          };
          if (runs && runs > 1 && interval) {
            provParams.runs = String(runs);
            provParams.interval = String(interval);
          }
          if (body.reaction) {
            provParams.reaction = body.reaction;
          }

          let provResult: any = null;
          
          if (enableFallback) {
            const fallbackResult = await tryWithFallback(supabase, service, provParams, maxRetries);
            if (fallbackResult) {
              provResult = fallbackResult.result;
            }
          } else {
            // Direct call with retry
            const { data: provider } = await supabase
              .from("api_providers")
              .select("api_url, api_key")
              .eq("id", service.provider_id)
              .eq("is_active", true)
              .single();

            if (provider) {
              provResult = await callProviderWithRetry(
                provider.api_url, provider.api_key,
                { ...provParams, service: service.provider_service_id },
                maxRetries
              );
            }
          }

          if (provResult?.order) {
            await supabase.from("orders").update({
              provider_order_id: String(provResult.order),
              status: "processing",
            }).eq("id", order.id);
          } else if (provResult?.error && !acceptOnApiError) {
            await supabase.from("profiles").update({ balance: profile.balance }).eq("user_id", userId);
            await supabase.from("orders").update({ status: "cancelled" }).eq("id", order.id);
            return jsonResponse({ error: `Provider error: ${provResult.error}` }, 400);
          }
        } catch {
          if (!acceptOnApiError) {
            await supabase.from("profiles").update({ balance: profile.balance }).eq("user_id", userId);
            await supabase.from("orders").update({ status: "cancelled" }).eq("id", order.id);
            return jsonResponse({ error: "Provider connection failed" }, 500);
          }
        }
      }

      return jsonResponse({ order: order.id });
    }

    // ===== ACTION: status (check single order) =====
    if (action === "status") {
      const orderId = body.order;
      if (!orderId) {
        return jsonResponse({ error: "Missing parameter: order" }, 400);
      }

      const { data: order, error: orderErr } = await supabase
        .from("orders")
        .select("id, charge, status, start_count, quantity, remains, link, created_at, service_id, provider_order_id")
        .eq("id", orderId)
        .eq("user_id", userId)
        .single();

      if (orderErr || !order) {
        return jsonResponse({ error: "Order not found" }, 404);
      }

      // If order has provider_order_id, try to get live status from provider
      if (order.provider_order_id && order.status !== "completed" && order.status !== "cancelled") {
        try {
          const { data: service } = await supabase
            .from("services")
            .select("provider_id")
            .eq("id", order.service_id)
            .single();
          
          if (service?.provider_id) {
            const { data: provider } = await supabase
              .from("api_providers")
              .select("api_url, api_key")
              .eq("id", service.provider_id)
              .eq("is_active", true)
              .single();
            
            if (provider) {
              const liveResult = await callProviderWithRetry(provider.api_url, provider.api_key, {
                action: "status",
                order: order.provider_order_id,
              }, 1);
              
              if (liveResult.status) {
                const updateData: Record<string, unknown> = { status: liveResult.status };
                if (liveResult.start_count !== undefined) updateData.start_count = liveResult.start_count;
                if (liveResult.remains !== undefined) updateData.remains = liveResult.remains;
                await supabase.from("orders").update(updateData).eq("id", order.id);
                
                return jsonResponse({
                  order: order.id,
                  charge: order.charge,
                  status: liveResult.status,
                  start_count: liveResult.start_count ?? order.start_count,
                  quantity: order.quantity,
                  remains: liveResult.remains ?? order.remains,
                  link: order.link,
                  created_at: order.created_at,
                });
              }
            }
          }
        } catch {
          // Fall through to cached data
        }
      }

      return jsonResponse({
        order: order.id,
        charge: order.charge,
        status: order.status,
        start_count: order.start_count,
        quantity: order.quantity,
        remains: order.remains,
        link: order.link,
        created_at: order.created_at,
      });
    }

    // ===== ACTION: multi_status (check multiple orders) =====
    if (action === "multi_status") {
      const orderIds = body.orders;
      if (!orderIds) {
        return jsonResponse({ error: "Missing parameter: orders (comma-separated IDs)" }, 400);
      }

      const ids = String(orderIds).split(",").map(s => s.trim()).filter(Boolean);
      if (ids.length === 0 || ids.length > 100) {
        return jsonResponse({ error: "Provide 1-100 order IDs" }, 400);
      }

      const { data: orders } = await supabase
        .from("orders")
        .select("id, charge, status, start_count, quantity, remains, link, created_at")
        .in("id", ids)
        .eq("user_id", userId);

      const result: Record<string, unknown> = {};
      for (const o of (orders || [])) {
        result[o.id] = {
          charge: o.charge,
          status: o.status,
          start_count: o.start_count,
          quantity: o.quantity,
          remains: o.remains,
          link: o.link,
          created_at: o.created_at,
        };
      }

      return jsonResponse(result);
    }

    // ===== ACTION: cancel =====
    if (action === "cancel") {
      const orderId = body.order;
      if (!orderId) {
        return jsonResponse({ error: "Missing parameter: order" }, 400);
      }

      const { data: order } = await supabase
        .from("orders")
        .select("id, charge, status, provider_order_id, service_id, user_id, quantity, remains")
        .eq("id", orderId)
        .eq("user_id", userId)
        .single();

      if (!order) {
        return jsonResponse({ error: "Order not found" }, 404);
      }

      if (!["pending", "processing", "in progress"].includes(order.status)) {
        return jsonResponse({ error: `Cannot cancel order with status: ${order.status}` }, 400);
      }

      // Try to cancel at provider first
      if (order.provider_order_id) {
        try {
          const { data: service } = await supabase
            .from("services")
            .select("provider_id")
            .eq("id", order.service_id)
            .single();

          if (service?.provider_id) {
            const { data: provider } = await supabase
              .from("api_providers")
              .select("api_url, api_key")
              .eq("id", service.provider_id)
              .eq("is_active", true)
              .single();

            if (provider) {
              const cancelResult = await callProviderWithRetry(provider.api_url, provider.api_key, {
                action: "cancel",
                order: order.provider_order_id,
              }, 1);

              if (cancelResult.error) {
                return jsonResponse({ error: `Provider rejected cancel: ${cancelResult.error}` }, 400);
              }
            }
          }
        } catch {
          // If provider unreachable, still cancel locally
        }
      }

      // Calculate refund based on remains
      const delivered = order.remains !== null ? order.quantity - order.remains : 0;
      const refundRatio = order.quantity > 0 ? (order.quantity - delivered) / order.quantity : 1;
      const refundAmount = Math.floor(order.charge * refundRatio);

      await supabase.from("orders").update({ status: "cancelled" }).eq("id", order.id);

      if (refundAmount > 0) {
        const { data: currentProfile } = await supabase
          .from("profiles")
          .select("balance")
          .eq("user_id", userId)
          .single();

        if (currentProfile) {
          const newBal = currentProfile.balance + refundAmount;
          await supabase.from("profiles").update({ balance: newBal }).eq("user_id", userId);

          await supabase.from("transactions").insert({
            user_id: userId,
            type: "refund",
            amount: refundAmount,
            balance_before: currentProfile.balance,
            balance_after: newBal,
            status: "completed",
            description: `Refund for cancelled order #${order.id}`,
          });
        }
      }

      return jsonResponse({
        order: order.id,
        status: "cancelled",
        refund: refundAmount,
      });
    }

    // ===== ACTION: refill =====
    if (action === "refill") {
      const orderId = body.order;
      if (!orderId) {
        return jsonResponse({ error: "Missing parameter: order" }, 400);
      }

      const { data: order } = await supabase
        .from("orders")
        .select("id, status, provider_order_id, service_id, quantity, link")
        .eq("id", orderId)
        .eq("user_id", userId)
        .single();

      if (!order) {
        return jsonResponse({ error: "Order not found" }, 404);
      }

      if (order.status !== "completed" && order.status !== "partial") {
        return jsonResponse({ error: `Cannot refill order with status: ${order.status}` }, 400);
      }

      if (order.provider_order_id) {
        try {
          const { data: service } = await supabase
            .from("services")
            .select("provider_id, provider_service_id")
            .eq("id", order.service_id)
            .single();

          if (service?.provider_id) {
            const { data: provider } = await supabase
              .from("api_providers")
              .select("api_url, api_key")
              .eq("id", service.provider_id)
              .eq("is_active", true)
              .single();

            if (provider) {
              const refillResult = await callProviderWithRetry(provider.api_url, provider.api_key, {
                action: "refill",
                order: order.provider_order_id,
              }, maxRetries);

              if (refillResult.refill) {
                await supabase.from("orders").update({
                  status: "processing",
                  remains: order.quantity,
                  admin_note: `Refill requested. Provider refill ID: ${refillResult.refill}`,
                }).eq("id", order.id);

                return jsonResponse({
                  order: order.id,
                  refill: refillResult.refill,
                  status: "processing",
                });
              }

              if (refillResult.error) {
                return jsonResponse({ error: `Provider rejected refill: ${refillResult.error}` }, 400);
              }
            }
          }
        } catch (e) {
          return jsonResponse({ error: `Provider connection failed: ${e.message}` }, 500);
        }
      }

      await supabase.from("orders").update({
        status: "processing",
        remains: order.quantity,
        admin_note: "Refill requested by user via API",
      }).eq("id", order.id);

      return jsonResponse({
        order: order.id,
        status: "processing",
      });
    }

    // ===== ACTION: orders (list user orders) =====
    if (action === "orders") {
      const page = parseInt(body.page || "1", 10);
      const limit = Math.min(parseInt(body.limit || "100", 10), 500);
      const offset = (page - 1) * limit;

      let query = supabase
        .from("orders")
        .select("id, charge, status, quantity, remains, link, created_at, start_count, service_id, reaction", { count: "exact" })
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (body.status) {
        query = query.eq("status", body.status);
      }
      if (body.service) {
        query = query.eq("service_id", body.service);
      }

      const { data: orders, count } = await query;

      return jsonResponse({
        orders: (orders || []).map(o => ({
          order: o.id,
          service: o.service_id,
          charge: o.charge,
          status: o.status,
          quantity: o.quantity,
          remains: o.remains,
          start_count: o.start_count,
          link: o.link,
          reaction: o.reaction,
          created_at: o.created_at,
        })),
        total: count || 0,
        page,
        limit,
      });
    }

    return jsonResponse({ error: `Unknown action: ${action}` }, 400);
  } catch (error) {
    return jsonResponse({ error: error.message }, 500);
  }
});

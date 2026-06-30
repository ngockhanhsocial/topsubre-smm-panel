import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  try {
    let body: any = {};
    const contentType = req.headers.get("content-type") || "";
    
    if (req.method === "POST") {
      if (contentType.includes("application/json")) {
        body = await req.json();
      } else if (contentType.includes("application/x-www-form-urlencoded")) {
        const text = await req.text();
        const params = new URLSearchParams(text);
        params.forEach((v, k) => { body[k] = v; });
      } else {
        try { body = await req.json(); } catch { body = {}; }
      }
    }

    const url = new URL(req.url);
    const token = body.key || url.searchParams.get("key") || "";
    const domain = body.domain || url.searchParams.get("domain") || "";
    if (!token) return json({ error: "API key required" }, 401);

    // Authenticate via user's profile API key
    const { data: profile } = await supabase
      .from("profiles")
      .select("user_id, balance, api_key")
      .eq("api_key", token)
      .single();

    if (!profile) return json({ error: "Invalid API key" }, 403);

    // Find active child site owned by this user
    let siteQuery = supabase
      .from("child_sites")
      .select("*")
      .eq("user_id", profile.user_id)
      .eq("status", "active");
    
    if (domain) {
      siteQuery = siteQuery.eq("domain", domain);
    }

    const { data: siteList } = await siteQuery.limit(1);
    const site = siteList?.[0];

    if (!site) return json({ error: "No active child site found for this account" }, 403);

    const action = body.action || url.searchParams.get("action") || "";
    const markup = 1 + (site.markup_percent || 10) / 100;

    // ==================== SERVICES ====================
    if (action === "services") {
      const { data: services } = await supabase
        .from("services")
        .select("id, name, category_id, min_quantity, max_quantity, price_per_1000, description, enable_reactions, reaction_mode")
        .eq("is_active", true)
        .order("sort_order");

      // Get categories for names
      const { data: categories } = await supabase.from("categories").select("id, name").eq("is_active", true);
      const catMap: Record<string, string> = {};
      (categories || []).forEach((c: any) => { catMap[c.id] = c.name; });

      const result = (services || []).map((s: any) => ({
        service: s.id,
        name: s.name,
        type: "Default",
        category: catMap[s.category_id] || "Uncategorized",
        rate: Math.ceil(s.price_per_1000 * markup),
        min: s.min_quantity,
        max: s.max_quantity,
        dripfeed: true,
        refill: true,
        cancel: true,
        desc: s.description || "",
      }));

      return json(result);
    }

    // ==================== ADD ORDER ====================
    if (action === "add") {
      const { service, link, quantity, runs, interval, reaction } = body;
      if (!service || !link || !quantity) return json({ error: "Missing service, link, or quantity" }, 400);

      const { data: svc } = await supabase.from("services").select("*").eq("id", service).eq("is_active", true).single();
      if (!svc) return json({ error: "Service not found" }, 404);

      const qty = Number(quantity);
      if (isNaN(qty) || qty < svc.min_quantity || qty > svc.max_quantity) {
        return json({ error: `Quantity must be between ${svc.min_quantity} and ${svc.max_quantity}` }, 400);
      }

      const parentCharge = Math.round((svc.price_per_1000 / 1000) * qty);
      const childCharge = Math.round(parentCharge * markup);

      // ATOMIC balance deduction
      const { data: profile } = await supabase.from("profiles").select("balance").eq("user_id", site.user_id).single();
      const { data: newBalanceData, error: balErr } = await supabase.rpc(
        "deduct_balance",
        { p_user_id: site.user_id, p_amount: parentCharge },
      );
      if (balErr) return json({ error: "Insufficient balance" }, 400);
      const newBalance = Number(newBalanceData);

      // Create parent order
      const orderData: any = {
        user_id: site.user_id,
        service_id: service,
        link,
        quantity: qty,
        charge: parentCharge,
        status: "pending",
      };
      
      // Drip feed support
      if (runs && Number(runs) > 1) {
        orderData.drip_feed = true;
        orderData.drip_feed_runs = Number(runs);
        orderData.drip_feed_interval = Number(interval) || 60;
      }
      
      // Reaction support
      if (reaction && svc.enable_reactions) {
        orderData.reaction = reaction;
      }

      const { data: order, error: orderErr } = await supabase.from("orders").insert(orderData).select().single();
      if (orderErr) {
        // Refund on failure
        await supabase.from("profiles").update({ balance: profile.balance }).eq("user_id", site.user_id);
        return json({ error: "Failed to create order: " + orderErr.message }, 500);
      }

      // Track child site order
      await supabase.from("child_site_orders").insert({
        child_site_id: site.id,
        parent_order_id: order.id,
        link,
        service_id: service,
        quantity: qty,
        charge: parentCharge,
        child_charge: childCharge,
        status: "pending",
      });

      // Record transaction
      await supabase.from("transactions").insert({
        user_id: site.user_id,
        type: "order",
        amount: parentCharge,
        balance_before: profile.balance,
        balance_after: newBalance,
        status: "completed",
        description: `[Đại lý] ${site.domain} - ${svc.name} x${qty}`,
      });

      return json({ order: order.id, charge: childCharge, status: "pending" });
    }

    // ==================== STATUS ====================
    if (action === "status") {
      const orderId = body.order;
      if (!orderId) return json({ error: "Order ID required" }, 400);

      const { data: cso } = await supabase
        .from("child_site_orders")
        .select("*, parent:parent_order_id(status, start_count, remains, charge, quantity, link, created_at)")
        .eq("child_site_id", site.id)
        .eq("parent_order_id", orderId)
        .single();

      if (!cso) return json({ error: "Order not found" }, 404);
      const p = (cso as any).parent;

      return json({
        order: orderId,
        status: p?.status || cso.status,
        charge: cso.child_charge,
        start_count: p?.start_count || 0,
        quantity: p?.quantity || cso.quantity,
        remains: p?.remains || 0,
        link: cso.link,
        created_at: cso.created_at,
      });
    }

    // ==================== MULTI STATUS ====================
    if (action === "multi_status") {
      const ordersStr = body.orders || "";
      if (!ordersStr) return json({ error: "Orders parameter required (comma-separated IDs)" }, 400);
      
      const orderIds = ordersStr.split(",").map((id: string) => id.trim()).filter(Boolean).slice(0, 100);
      if (orderIds.length === 0) return json({ error: "No valid order IDs" }, 400);

      const { data: csos } = await supabase
        .from("child_site_orders")
        .select("parent_order_id, child_charge, quantity, status, parent:parent_order_id(status, start_count, remains, charge)")
        .eq("child_site_id", site.id)
        .in("parent_order_id", orderIds);

      const result: Record<string, any> = {};
      (csos || []).forEach((cso: any) => {
        const p = cso.parent;
        result[cso.parent_order_id] = {
          charge: cso.child_charge,
          status: p?.status || cso.status,
          start_count: p?.start_count || 0,
          quantity: cso.quantity,
          remains: p?.remains || 0,
        };
      });

      return json(result);
    }

    // ==================== CANCEL ====================
    if (action === "cancel") {
      const orderId = body.order;
      if (!orderId) return json({ error: "Order ID required" }, 400);

      const { data: cso } = await supabase
        .from("child_site_orders")
        .select("*, parent:parent_order_id(status, charge, remains, quantity)")
        .eq("child_site_id", site.id)
        .eq("parent_order_id", orderId)
        .single();

      if (!cso) return json({ error: "Order not found" }, 404);
      const p = (cso as any).parent;

      if (p?.status === "completed" || p?.status === "cancelled") {
        return json({ error: `Order already ${p.status}` }, 400);
      }

      // Calculate refund based on remains
      const remainsRatio = p?.remains && p?.quantity ? p.remains / p.quantity : 1;
      const refundAmount = Math.round(cso.charge * remainsRatio);

      // Cancel the parent order
      await supabase.from("orders").update({ status: "cancelled" }).eq("id", orderId);
      await supabase.from("child_site_orders").update({ status: "cancelled" }).eq("id", cso.id);

      // Refund to owner
      if (refundAmount > 0) {
        const { data: profile } = await supabase.from("profiles").select("balance").eq("user_id", site.user_id).single();
        if (profile) {
          const newBal = profile.balance + refundAmount;
          await supabase.from("profiles").update({ balance: newBal }).eq("user_id", site.user_id);
          await supabase.from("transactions").insert({
            user_id: site.user_id,
            type: "refund",
            amount: refundAmount,
            balance_before: profile.balance,
            balance_after: newBal,
            status: "completed",
            description: `[Đại lý] Hoàn tiền hủy đơn - ${site.domain}`,
          });
        }
      }

      return json({ order: orderId, status: "cancelled", refund: refundAmount });
    }

    // ==================== REFILL ====================
    if (action === "refill") {
      const orderId = body.order;
      if (!orderId) return json({ error: "Order ID required" }, 400);

      const { data: cso } = await supabase
        .from("child_site_orders")
        .select("*, parent:parent_order_id(status, service_id)")
        .eq("child_site_id", site.id)
        .eq("parent_order_id", orderId)
        .single();

      if (!cso) return json({ error: "Order not found" }, 404);
      const p = (cso as any).parent;

      if (!["completed", "partial"].includes(p?.status)) {
        return json({ error: "Only completed or partial orders can be refilled" }, 400);
      }

      // Set status back to processing for refill
      await supabase.from("orders").update({ status: "processing", admin_note: "Refill requested via reseller API" }).eq("id", orderId);
      await supabase.from("child_site_orders").update({ status: "processing" }).eq("id", cso.id);

      return json({ order: orderId, refill: true, status: "processing" });
    }

    // ==================== BALANCE ====================
    if (action === "balance") {
      const { data: profile } = await supabase.from("profiles").select("balance").eq("user_id", site.user_id).single();
      return json({ balance: profile?.balance || 0, currency: "VND" });
    }

    // ==================== ORDERS LIST ====================
    if (action === "orders") {
      const page = Math.max(1, Number(body.page) || 1);
      const limit = Math.min(500, Math.max(1, Number(body.limit) || 100));
      const offset = (page - 1) * limit;
      const statusFilter = body.status || null;
      const serviceFilter = body.service || null;

      let query = supabase
        .from("child_site_orders")
        .select("parent_order_id, service_id, child_charge, quantity, status, link, created_at, parent:parent_order_id(status, start_count, remains, reaction)", { count: "exact" })
        .eq("child_site_id", site.id)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (serviceFilter) query = query.eq("service_id", serviceFilter);

      const { data: csos, count } = await query;

      const orders = (csos || [])
        .filter((cso: any) => !statusFilter || (cso.parent?.status || cso.status) === statusFilter)
        .map((cso: any) => ({
          order: cso.parent_order_id,
          service: cso.service_id,
          charge: cso.child_charge,
          status: cso.parent?.status || cso.status,
          quantity: cso.quantity,
          remains: cso.parent?.remains || 0,
          start_count: cso.parent?.start_count || 0,
          link: cso.link,
          reaction: cso.parent?.reaction || null,
          created_at: cso.created_at,
        }));

      return json({ orders, total: count || 0, page, limit });
    }

    return json({
      error: "Unknown action",
      available_actions: ["services", "add", "status", "multi_status", "cancel", "refill", "balance", "orders"],
    }, 400);
  } catch (err: any) {
    return json({ error: err.message || "Internal server error" }, 500);
  }
});

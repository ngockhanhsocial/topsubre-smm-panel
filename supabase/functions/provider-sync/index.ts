import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

// Call provider's API v2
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

    // Auth check - admin only
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Unauthorized" }, 401);

    const token = authHeader.replace("Bearer ", "");
    const { data: userData, error: authErr } = await supabase.auth.getUser(token);
    if (authErr || !userData?.user) return json({ error: "Unauthorized" }, 401);

    const { data: isAdmin } = await supabase.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (!isAdmin) return json({ error: "Forbidden" }, 403);

    const body = await req.json();
    const { action, provider_id } = body;

    // ===== ACTION: list_services - Get raw service list from provider =====
    if (action === "list_services") {
      if (!provider_id) return json({ error: "provider_id required" }, 400);
      const { data: provider } = await supabase.from("api_providers").select("*").eq("id", provider_id).single();
      if (!provider) return json({ error: "Provider not found" }, 404);
      const services = await callProvider(provider.api_url, provider.api_key, { action: "services" });
      if (!Array.isArray(services)) return json({ error: "Invalid response", details: services }, 400);
      return json({ services });
    }

    // ===== ACTION: sync_services - Import/update services from provider =====
    if (action === "sync_services") {
      if (!provider_id) return json({ error: "provider_id required" }, 400);

      const { data: provider } = await supabase
        .from("api_providers")
        .select("*")
        .eq("id", provider_id)
        .single();

      if (!provider) return json({ error: "Provider not found" }, 404);

      // Fetch pricing config from site_settings
      const { data: settingsData } = await supabase.from("site_settings").select("key, value");
      const cfg: Record<string, string> = {};
      (settingsData || []).forEach((s: any) => { cfg[s.key] = s.value; });
      const currencyRate = parseFloat(cfg.currency_rate) || 1;
      const pricingMode = cfg.pricing_mode || "per_1000";
      const markupPercent = parseFloat(provider.markup_percent) || 0;

      // Fetch services from provider
      const services = await callProvider(provider.api_url, provider.api_key, { action: "services" });

      if (!Array.isArray(services)) {
        return json({ error: "Invalid response from provider", details: services }, 400);
      }

      // ===== DEEP AUTO-CREATE: Platform → Parent Category → Child Category =====
      // Common platform keywords for auto-detection
      const platformKeywords: Record<string, { name: string; icon: string; slug: string }> = {
        facebook: { name: "Facebook", icon: "facebook", slug: "facebook" },
        fb: { name: "Facebook", icon: "facebook", slug: "facebook" },
        instagram: { name: "Instagram", icon: "instagram", slug: "instagram" },
        ig: { name: "Instagram", icon: "instagram", slug: "instagram" },
        tiktok: { name: "TikTok", icon: "music", slug: "tiktok" },
        youtube: { name: "YouTube", icon: "youtube", slug: "youtube" },
        yt: { name: "YouTube", icon: "youtube", slug: "youtube" },
        twitter: { name: "Twitter / X", icon: "twitter", slug: "twitter" },
        x: { name: "Twitter / X", icon: "twitter", slug: "twitter" },
        telegram: { name: "Telegram", icon: "send", slug: "telegram" },
        tg: { name: "Telegram", icon: "send", slug: "telegram" },
        spotify: { name: "Spotify", icon: "music", slug: "spotify" },
        twitch: { name: "Twitch", icon: "twitch", slug: "twitch" },
        discord: { name: "Discord", icon: "message-circle", slug: "discord" },
        linkedin: { name: "LinkedIn", icon: "linkedin", slug: "linkedin" },
        pinterest: { name: "Pinterest", icon: "image", slug: "pinterest" },
        snapchat: { name: "Snapchat", icon: "camera", slug: "snapchat" },
        threads: { name: "Threads", icon: "at-sign", slug: "threads" },
        shopee: { name: "Shopee", icon: "shopping-bag", slug: "shopee" },
        lazada: { name: "Lazada", icon: "shopping-cart", slug: "lazada" },
        google: { name: "Google", icon: "search", slug: "google" },
        website: { name: "Website Traffic", icon: "globe", slug: "website-traffic" },
        traffic: { name: "Website Traffic", icon: "globe", slug: "website-traffic" },
        soundcloud: { name: "SoundCloud", icon: "music", slug: "soundcloud" },
        reddit: { name: "Reddit", icon: "message-square", slug: "reddit" },
        whatsapp: { name: "WhatsApp", icon: "phone", slug: "whatsapp" },
        zalo: { name: "Zalo", icon: "message-circle", slug: "zalo" },
      };

      // Detect platform from category name
      function detectPlatform(categoryName: string): { name: string; icon: string; slug: string } | null {
        const lower = categoryName.toLowerCase();
        for (const [keyword, info] of Object.entries(platformKeywords)) {
          // Match at word boundaries to avoid false positives
          const regex = new RegExp(`\\b${keyword}\\b`, "i");
          if (regex.test(lower)) return info;
        }
        return null;
      }

      // Parse category name into platform + parent + child
      // Patterns: "Facebook - Like", "Facebook Like Post", "Instagram > Followers"
      function parseCategoryName(rawName: string): {
        platformSlug: string | null;
        platformInfo: { name: string; icon: string; slug: string } | null;
        parentName: string | null;
        childName: string;
      } {
        const name = rawName.trim();
        const platformInfo = detectPlatform(name);
        
        if (!platformInfo) {
          return { platformSlug: null, platformInfo: null, parentName: null, childName: name };
        }

        // Try to split by common delimiters: " - ", " > ", " | ", " / "
        const delimiters = [" - ", " > ", " | ", " / "];
        for (const delim of delimiters) {
          if (name.includes(delim)) {
            const parts = name.split(delim).map(p => p.trim()).filter(Boolean);
            if (parts.length >= 3) {
              // 3+ parts: "Facebook - Like - Post" → platform=Facebook, parent="Facebook Like", child="Facebook Like Post"
              return {
                platformSlug: platformInfo.slug,
                platformInfo,
                parentName: parts.slice(0, 2).join(" "),
                childName: name,
              };
            }
            if (parts.length === 2) {
              // 2 parts: "Facebook - Like" → platform=Facebook, parent="Facebook", child=full name
              return {
                platformSlug: platformInfo.slug,
                platformInfo,
                parentName: platformInfo.name,
                childName: name,
              };
            }
          }
        }

        // No delimiter found but platform detected: use platform as parent
        return {
          platformSlug: platformInfo.slug,
          platformInfo,
          parentName: platformInfo.name,
          childName: name,
        };
      }

      // Cache maps for platforms and categories
      const platformCache = new Map<string, string>(); // slug → id
      const parentCatCache = new Map<string, string>(); // name → id
      const categoryMap = new Map<string, string>(); // full category name → id

      // Pre-load existing platforms
      const { data: existingPlatforms } = await supabase.from("platforms").select("id, slug, name");
      for (const p of (existingPlatforms || [])) {
        platformCache.set(p.slug, p.id);
      }

      // Pre-load existing categories
      const { data: existingCategories } = await supabase.from("categories").select("id, name, parent_id, platform_id");
      for (const c of (existingCategories || [])) {
        categoryMap.set(c.name, c.id);
        if (!c.parent_id) {
          parentCatCache.set(c.name, c.id);
        }
      }

      // Helper: ensure platform exists
      async function ensurePlatform(info: { name: string; icon: string; slug: string }): Promise<string> {
        if (platformCache.has(info.slug)) return platformCache.get(info.slug)!;

        // Check if exists by name (case insensitive match via exact name)
        const existing = (existingPlatforms || []).find(p => p.name.toLowerCase() === info.name.toLowerCase());
        if (existing) {
          platformCache.set(info.slug, existing.id);
          return existing.id;
        }

        const { data: newPlat } = await supabase.from("platforms").insert({
          name: info.name,
          slug: info.slug,
          icon: info.icon,
          is_active: true,
          auto_getlink: info.slug === "facebook" || info.slug === "tiktok",
        }).select("id").single();

        if (newPlat) {
          platformCache.set(info.slug, newPlat.id);
          return newPlat.id;
        }
        throw new Error(`Failed to create platform: ${info.name}`);
      }

      // Helper: ensure parent category exists
      async function ensureParentCategory(name: string, platformId: string | null): Promise<string> {
        const cacheKey = `${name}|${platformId || ""}`;
        if (parentCatCache.has(name)) return parentCatCache.get(name)!;

        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "other";

        const { data: existing } = await supabase
          .from("categories")
          .select("id")
          .eq("name", name)
          .is("parent_id", null)
          .single();

        if (existing) {
          parentCatCache.set(name, existing.id);
          // Update platform_id if not set
          if (platformId) {
            await supabase.from("categories").update({ platform_id: platformId }).eq("id", existing.id).is("platform_id", null);
          }
          return existing.id;
        }

        const { data: newCat } = await supabase.from("categories").insert({
          name,
          slug,
          platform_id: platformId,
          is_active: true,
        }).select("id").single();

        if (newCat) {
          parentCatCache.set(name, newCat.id);
          return newCat.id;
        }
        throw new Error(`Failed to create parent category: ${name}`);
      }

      // Helper: ensure child category exists
      async function ensureChildCategory(name: string, parentId: string | null, platformId: string | null): Promise<string> {
        if (categoryMap.has(name)) return categoryMap.get(name)!;

        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "other";

        const { data: existing } = await supabase
          .from("categories")
          .select("id")
          .eq("name", name)
          .single();

        if (existing) {
          categoryMap.set(name, existing.id);
          // Update parent_id and platform_id if not set
          const updates: Record<string, unknown> = {};
          if (parentId) updates.parent_id = parentId;
          if (platformId) updates.platform_id = platformId;
          if (Object.keys(updates).length > 0) {
            await supabase.from("categories").update(updates).eq("id", existing.id);
          }
          return existing.id;
        }

        const { data: newCat } = await supabase.from("categories").insert({
          name,
          slug,
          parent_id: parentId,
          platform_id: platformId,
          is_active: true,
        }).select("id").single();

        if (newCat) {
          categoryMap.set(name, newCat.id);
          return newCat.id;
        }
        throw new Error(`Failed to create child category: ${name}`);
      }

      let imported = 0;
      let updated = 0;
      let skipped = 0;
      let platformsCreated = 0;
      let categoriesCreated = 0;
      const errors: string[] = [];

      const initialPlatformCount = platformCache.size;
      const initialCategoryCount = categoryMap.size;

      for (const svc of services) {
        try {
          const rawCategoryName = svc.category || "Khác";
          const parsed = parseCategoryName(rawCategoryName);

          let platformId: string | null = null;
          let parentCategoryId: string | null = null;
          let categoryId: string;

          // Step 1: Create/find platform
          if (parsed.platformInfo) {
            platformId = await ensurePlatform(parsed.platformInfo);
          }

          // Step 2: Create/find parent category
          if (parsed.parentName && parsed.parentName !== parsed.childName) {
            parentCategoryId = await ensureParentCategory(parsed.parentName, platformId);
          }

          // Step 3: Create/find child category (the actual category for the service)
          categoryId = await ensureChildCategory(parsed.childName, parentCategoryId, platformId);

          const providerServiceId = String(svc.service);

          // Check if already imported
          const { data: existing } = await supabase
            .from("services")
            .select("id")
            .eq("provider_id", provider_id)
            .eq("provider_service_id", providerServiceId)
            .single();

          // Calculate selling price: rate × currencyRate × (1 + markup%)
          let rawRate = parseFloat(svc.rate) || 0;
          let sellingPrice = rawRate * currencyRate * (1 + markupPercent / 100);
          if (pricingMode === "per_1") {
            sellingPrice = sellingPrice / 1000;
          }

          // Detect service type from provider data
          const svcType = (svc.type || "").toLowerCase();
          const enableReactions = svcType.includes("reaction");
          const reactionMode = enableReactions ? "multi" : "none";

          const serviceData: Record<string, unknown> = {
            name: svc.name || `Service ${svc.service}`,
            category_id: categoryId,
            price_per_1000: pricingMode === "per_1000" ? Math.ceil(sellingPrice) : Math.ceil(sellingPrice * 1000),
            min_quantity: parseInt(svc.min) || 10,
            max_quantity: parseInt(svc.max) || 100000,
            description: svc.desc || svc.description || null,
            provider_id: provider_id,
            provider_service_id: providerServiceId,
            is_active: true,
            enable_reactions: enableReactions,
            reaction_mode: reactionMode,
          };

          // Detect dripfeed support
          if (svc.dripfeed !== undefined) {
            serviceData.allow_dripfeed = !!svc.dripfeed;
          }

          // Detect refill/cancel support
          if (svc.refill !== undefined) serviceData.allow_refill = !!svc.refill;
          if (svc.cancel !== undefined) serviceData.allow_cancel = !!svc.cancel;

          // Add refill/cancel info to description
          if (svc.refill !== undefined || svc.cancel !== undefined) {
            const notes: string[] = [];
            if (svc.refill) notes.push("Refill: ✓");
            if (svc.cancel) notes.push("Cancel: ✓");
            if (notes.length > 0) {
              serviceData.description = [serviceData.description, notes.join(" | ")].filter(Boolean).join("\n");
            }
          }

          if (existing) {
            await supabase.from("services").update(serviceData).eq("id", existing.id);
            updated++;
          } else {
            await supabase.from("services").insert(serviceData);
            imported++;
          }
        } catch (e) {
          skipped++;
          errors.push(`Service ${svc.service}: ${e.message}`);
        }
      }

      platformsCreated = platformCache.size - initialPlatformCount;
      categoriesCreated = categoryMap.size - initialCategoryCount;

      return json({
        success: true,
        total: services.length,
        imported,
        updated,
        skipped,
        platforms_created: platformsCreated,
        categories_created: categoriesCreated,
        total_platforms: platformCache.size,
        total_categories: categoryMap.size,
        errors: errors.length > 0 ? errors.slice(0, 10) : undefined,
      });
    }

    // ===== ACTION: sync_prices - Only update prices from provider (no new imports) =====
    if (action === "sync_prices") {
      if (!provider_id) return json({ error: "provider_id required" }, 400);

      const { data: provider } = await supabase
        .from("api_providers")
        .select("*")
        .eq("id", provider_id)
        .single();
      if (!provider) return json({ error: "Provider not found" }, 404);

      const { data: settingsData } = await supabase.from("site_settings").select("key, value");
      const cfg: Record<string, string> = {};
      (settingsData || []).forEach((s: any) => { cfg[s.key] = s.value; });
      const currencyRate = parseFloat(cfg.currency_rate) || 1;
      const pricingMode = cfg.pricing_mode || "per_1000";
      const markupPercent = parseFloat(provider.markup_percent) || 0;

      const services = await callProvider(provider.api_url, provider.api_key, { action: "services" });
      if (!Array.isArray(services)) return json({ error: "Invalid response", details: services }, 400);

      let updatedCount = 0;
      let unchangedCount = 0;

      for (const svc of services) {
        const providerServiceId = String(svc.service);
        const { data: existing } = await supabase
          .from("services")
          .select("id, price_per_1000, min_quantity, max_quantity")
          .eq("provider_id", provider_id)
          .eq("provider_service_id", providerServiceId)
          .single();

        if (!existing) continue;

        let rawRate = parseFloat(svc.rate) || 0;
        let sellingPrice = rawRate * currencyRate * (1 + markupPercent / 100);
        if (pricingMode === "per_1") sellingPrice = sellingPrice / 1000;
        const newPrice = pricingMode === "per_1000" ? Math.ceil(sellingPrice) : Math.ceil(sellingPrice * 1000);
        const newMin = parseInt(svc.min) || 10;
        const newMax = parseInt(svc.max) || 100000;

        if (existing.price_per_1000 !== newPrice || existing.min_quantity !== newMin || existing.max_quantity !== newMax) {
          await supabase.from("services").update({
            price_per_1000: newPrice,
            min_quantity: newMin,
            max_quantity: newMax,
          }).eq("id", existing.id);
          updatedCount++;
        } else {
          unchangedCount++;
        }
      }

      return json({ success: true, updated: updatedCount, unchanged: unchangedCount, total: services.length });
    }

    // ===== ACTION: compare_prices - Preview price changes without applying =====
    if (action === "compare_prices") {
      if (!provider_id) return json({ error: "provider_id required" }, 400);

      const { data: provider } = await supabase.from("api_providers").select("*").eq("id", provider_id).single();
      if (!provider) return json({ error: "Provider not found" }, 404);

      const { data: settingsData } = await supabase.from("site_settings").select("key, value");
      const cfg: Record<string, string> = {};
      (settingsData || []).forEach((s: any) => { cfg[s.key] = s.value; });
      const currencyRate = parseFloat(cfg.currency_rate) || 1;
      const pricingMode = cfg.pricing_mode || "per_1000";
      const customMarkup = body.markup_percent !== undefined ? parseFloat(body.markup_percent) : null;
      const markupPercent = customMarkup !== null ? customMarkup : (parseFloat(provider.markup_percent) || 0);

      const services = await callProvider(provider.api_url, provider.api_key, { action: "services" });
      if (!Array.isArray(services)) return json({ error: "Invalid response", details: services }, 400);

      const comparisons: unknown[] = [];
      let changedCount = 0;

      for (const svc of services) {
        const providerServiceId = String(svc.service);
        const { data: existing } = await supabase
          .from("services")
          .select("id, name, price_per_1000, min_quantity, max_quantity")
          .eq("provider_id", provider_id)
          .eq("provider_service_id", providerServiceId)
          .single();

        if (!existing) continue;

        let rawRate = parseFloat(svc.rate) || 0;
        let sellingPrice = rawRate * currencyRate * (1 + markupPercent / 100);
        if (pricingMode === "per_1") sellingPrice = sellingPrice / 1000;
        const newPrice = pricingMode === "per_1000" ? Math.ceil(sellingPrice) : Math.ceil(sellingPrice * 1000);
        const newMin = parseInt(svc.min) || 10;
        const newMax = parseInt(svc.max) || 100000;

        const priceChanged = existing.price_per_1000 !== newPrice;
        const minChanged = existing.min_quantity !== newMin;
        const maxChanged = existing.max_quantity !== newMax;

        if (priceChanged || minChanged || maxChanged) changedCount++;

        comparisons.push({
          service_id: existing.id,
          provider_service_id: providerServiceId,
          name: existing.name,
          old_price: existing.price_per_1000,
          new_price: newPrice,
          price_diff: newPrice - existing.price_per_1000,
          old_min: existing.min_quantity,
          new_min: newMin,
          old_max: existing.max_quantity,
          new_max: newMax,
          provider_rate: rawRate,
          changed: priceChanged || minChanged || maxChanged,
        });
      }

      return json({
        success: true,
        comparisons,
        total: comparisons.length,
        changed: changedCount,
        unchanged: comparisons.length - changedCount,
        markup_percent: markupPercent,
        currency_rate: currencyRate,
      });
    }

    // ===== ACTION: place_order - Forward order to provider =====
    if (action === "place_order") {
      const { order_id } = body;
      if (!order_id) return json({ error: "order_id required" }, 400);

      const { data: order } = await supabase
        .from("orders")
        .select("*, services(provider_id, provider_service_id, enable_reactions, reaction_mode)")
        .eq("id", order_id)
        .single();

      if (!order) return json({ error: "Order not found" }, 404);
      if (!order.services?.provider_id || !order.services?.provider_service_id) {
        return json({ error: "Service has no provider configured" }, 400);
      }

      const { data: provider } = await supabase
        .from("api_providers")
        .select("*")
        .eq("id", order.services.provider_id)
        .single();

      if (!provider) return json({ error: "Provider not found" }, 404);

      // Build provider API params
      const providerParams: Record<string, string> = {
        action: "add",
        service: order.services.provider_service_id,
        link: order.link,
        quantity: String(order.quantity),
      };

      // Drip feed params
      if (order.drip_feed && order.drip_feed_runs && order.drip_feed_interval) {
        providerParams.runs = String(order.drip_feed_runs);
        providerParams.interval = String(order.drip_feed_interval);
      }

      // Pass reaction type to provider if enabled
      const reactionMode = order.services?.reaction_mode || (order.services?.enable_reactions ? "multi" : "none");
      if (reactionMode !== "none" && order.reaction) {
        providerParams.reaction = order.reaction;
      }

      const result = await callProvider(provider.api_url, provider.api_key, providerParams);

      if (result.order) {
        await supabase
          .from("orders")
          .update({
            provider_order_id: String(result.order),
            status: "processing",
          })
          .eq("id", order_id);

        return json({ success: true, provider_order_id: result.order });
      }

      return json({ error: "Provider error", details: result }, 400);
    }

    // ===== ACTION: check_status - Check order status from provider =====
    if (action === "check_status") {
      const { order_id } = body;

      // Single order check
      if (order_id) {
        const { data: order } = await supabase
          .from("orders")
          .select("*, services(provider_id, provider_service_id)")
          .eq("id", order_id)
          .single();

        if (!order?.provider_order_id || !order.services?.provider_id) {
          return json({ error: "Order has no provider info" }, 400);
        }

        const { data: provider } = await supabase
          .from("api_providers")
          .select("*")
          .eq("id", order.services.provider_id)
          .single();

        if (!provider) return json({ error: "Provider not found" }, 404);

        const result = await callProvider(provider.api_url, provider.api_key, {
          action: "status",
          order: order.provider_order_id,
        });

        if (result.status) {
          const updateData: Record<string, unknown> = { status: result.status };
          if (result.start_count !== undefined) updateData.start_count = result.start_count;
          if (result.remains !== undefined) updateData.remains = result.remains;

          await supabase.from("orders").update(updateData).eq("id", order_id);

          // Auto-refund for cancelled/partial from provider
          if (["cancelled", "partial"].includes(result.status) && order.status !== result.status) {
            const remains = result.remains !== undefined ? parseInt(result.remains) : 0;
            if (remains > 0 && order.quantity > 0) {
              const refundRatio = remains / order.quantity;
              const refundAmount = Math.floor(order.charge * refundRatio);
              if (refundAmount > 0) {
                const { data: profile } = await supabase
                  .from("profiles")
                  .select("balance")
                  .eq("user_id", order.user_id)
                  .single();
                if (profile) {
                  const newBal = profile.balance + refundAmount;
                  await supabase.from("profiles").update({ balance: newBal }).eq("user_id", order.user_id);
                  await supabase.from("transactions").insert({
                    user_id: order.user_id,
                    type: "refund",
                    amount: refundAmount,
                    balance_before: profile.balance,
                    balance_after: newBal,
                    status: "completed",
                    description: `Auto-refund: Order #${order.id} ${result.status} (${remains} remains)`,
                  });
                }
              }
            }
          }
        }

        return json({ success: true, ...result });
      }

      // Batch check - all processing orders
      const { data: orders } = await supabase
        .from("orders")
        .select("id, provider_order_id, charge, quantity, user_id, status, services(provider_id)")
        .in("status", ["processing", "pending", "in progress"])
        .not("provider_order_id", "is", null)
        .limit(500);

      if (!orders?.length) return json({ success: true, checked: 0 });

      // Group by provider for efficiency
      const providerOrders = new Map<string, typeof orders>();
      for (const o of orders) {
        const pid = (o.services as any)?.provider_id;
        if (!pid) continue;
        if (!providerOrders.has(pid)) providerOrders.set(pid, []);
        providerOrders.get(pid)!.push(o);
      }

      let checked = 0;
      let statusChanged = 0;
      let refunded = 0;

      for (const [pid, ords] of providerOrders) {
        const { data: provider } = await supabase
          .from("api_providers")
          .select("*")
          .eq("id", pid)
          .single();

        if (!provider) continue;

        // Try multi-order status API first (more efficient)
        const orderIdsStr = ords.map(o => o.provider_order_id).join(",");
        try {
          const multiResult = await callProvider(provider.api_url, provider.api_key, {
            action: "status",
            orders: orderIdsStr,
          });

          // If provider supports multi-order response (object keyed by order id)
          if (multiResult && typeof multiResult === "object" && !multiResult.error && !multiResult.status) {
            for (const o of ords) {
              const r = multiResult[o.provider_order_id!];
              if (!r?.status) continue;

              const updateData: Record<string, unknown> = { status: r.status };
              if (r.start_count !== undefined) updateData.start_count = r.start_count;
              if (r.remains !== undefined) updateData.remains = r.remains;
              await supabase.from("orders").update(updateData).eq("id", o.id);
              if (r.status !== o.status) statusChanged++;
              checked++;

              // Auto-refund
              if (["cancelled", "partial"].includes(r.status) && o.status !== r.status) {
                const remains = r.remains !== undefined ? parseInt(r.remains) : 0;
                if (remains > 0 && o.quantity > 0) {
                  const refundAmount = Math.floor(o.charge * (remains / o.quantity));
                  if (refundAmount > 0) {
                    const { data: profile } = await supabase.from("profiles").select("balance").eq("user_id", o.user_id).single();
                    if (profile) {
                      await supabase.from("profiles").update({ balance: profile.balance + refundAmount }).eq("user_id", o.user_id);
                      await supabase.from("transactions").insert({
                        user_id: o.user_id, type: "refund", amount: refundAmount,
                        balance_before: profile.balance, balance_after: profile.balance + refundAmount,
                        status: "completed", description: `Auto-refund: Order #${o.id} ${r.status}`,
                      });
                      refunded++;
                    }
                  }
                }
              }
            }
            continue; // Skip single-order fallback
          }
        } catch {
          // Multi-order not supported, fall through to single
        }

        // Fallback: single order status checks
        for (const o of ords) {
          try {
            const result = await callProvider(provider.api_url, provider.api_key, {
              action: "status",
              order: o.provider_order_id!,
            });

            if (result.status) {
              const updateData: Record<string, unknown> = { status: result.status };
              if (result.start_count !== undefined) updateData.start_count = result.start_count;
              if (result.remains !== undefined) updateData.remains = result.remains;
              await supabase.from("orders").update(updateData).eq("id", o.id);
              if (result.status !== o.status) statusChanged++;
              checked++;

              // Auto-refund for cancelled/partial
              if (["cancelled", "partial"].includes(result.status) && o.status !== result.status) {
                const remains = result.remains !== undefined ? parseInt(result.remains) : 0;
                if (remains > 0 && o.quantity > 0) {
                  const refundAmount = Math.floor(o.charge * (remains / o.quantity));
                  if (refundAmount > 0) {
                    const { data: profile } = await supabase.from("profiles").select("balance").eq("user_id", o.user_id).single();
                    if (profile) {
                      await supabase.from("profiles").update({ balance: profile.balance + refundAmount }).eq("user_id", o.user_id);
                      await supabase.from("transactions").insert({
                        user_id: o.user_id, type: "refund", amount: refundAmount,
                        balance_before: profile.balance, balance_after: profile.balance + refundAmount,
                        status: "completed", description: `Auto-refund: Order #${o.id} ${result.status}`,
                      });
                      refunded++;
                    }
                  }
                }
              }
            }
          } catch {
            // skip individual failures
          }
        }
      }

      return json({ success: true, checked, status_changed: statusChanged, refunded });
    }

    // ===== ACTION: cancel_order - Cancel order at provider =====
    if (action === "cancel_order") {
      const { order_id } = body;
      if (!order_id) return json({ error: "order_id required" }, 400);

      const { data: order } = await supabase
        .from("orders")
        .select("*, services(provider_id)")
        .eq("id", order_id)
        .single();

      if (!order) return json({ error: "Order not found" }, 404);
      if (!order.provider_order_id) return json({ error: "No provider order ID" }, 400);

      const { data: provider } = await supabase
        .from("api_providers")
        .select("*")
        .eq("id", (order.services as any)?.provider_id)
        .single();

      if (!provider) return json({ error: "Provider not found" }, 404);

      const result = await callProvider(provider.api_url, provider.api_key, {
        action: "cancel",
        order: order.provider_order_id,
      });

      if (result.cancel) {
        // Auto-refund
        const { data: profile } = await supabase.from("profiles").select("balance").eq("user_id", order.user_id).single();
        if (profile) {
          const refundAmount = order.charge;
          await supabase.from("profiles").update({ balance: profile.balance + refundAmount }).eq("user_id", order.user_id);
          await supabase.from("orders").update({ status: "cancelled" }).eq("id", order.id);
          await supabase.from("transactions").insert({
            user_id: order.user_id, type: "refund", amount: refundAmount,
            balance_before: profile.balance, balance_after: profile.balance + refundAmount,
            status: "completed", description: `Cancel refund: Order #${order.id}`,
          });
        }
        return json({ success: true, cancel: result.cancel });
      }

      return json({ error: "Provider rejected cancel", details: result }, 400);
    }

    // ===== ACTION: refill_order - Refill order at provider =====
    if (action === "refill_order") {
      const { order_id } = body;
      if (!order_id) return json({ error: "order_id required" }, 400);

      const { data: order } = await supabase
        .from("orders")
        .select("*, services(provider_id)")
        .eq("id", order_id)
        .single();

      if (!order) return json({ error: "Order not found" }, 404);
      if (!order.provider_order_id) return json({ error: "No provider order ID" }, 400);

      const { data: provider } = await supabase
        .from("api_providers")
        .select("*")
        .eq("id", (order.services as any)?.provider_id)
        .single();

      if (!provider) return json({ error: "Provider not found" }, 404);

      const result = await callProvider(provider.api_url, provider.api_key, {
        action: "refill",
        order: order.provider_order_id,
      });

      if (result.refill) {
        await supabase.from("orders").update({
          status: "processing",
          admin_note: `Refill: ${result.refill}`,
        }).eq("id", order.id);
        return json({ success: true, refill: result.refill });
      }

      return json({ error: "Provider rejected refill", details: result }, 400);
    }

    // ===== ACTION: test_connection - Test provider API =====
    if (action === "test_connection") {
      if (!provider_id) return json({ error: "provider_id required" }, 400);

      const { data: provider } = await supabase
        .from("api_providers")
        .select("*")
        .eq("id", provider_id)
        .single();

      if (!provider) return json({ error: "Provider not found" }, 404);

      try {
        const [balanceResult, servicesResult] = await Promise.all([
          callProvider(provider.api_url, provider.api_key, { action: "balance" }),
          callProvider(provider.api_url, provider.api_key, { action: "services" }),
        ]);

        return json({
          success: true,
          balance: balanceResult.balance,
          currency: balanceResult.currency,
          services_count: Array.isArray(servicesResult) ? servicesResult.length : 0,
          raw: balanceResult,
        });
      } catch (e) {
        return json({ error: "Connection failed", details: e.message }, 400);
      }
    }

    return json({ error: `Unknown action: ${action}` }, 400);
  } catch (error) {
    return json({ error: error.message }, 500);
  }
});

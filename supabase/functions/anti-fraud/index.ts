import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { corsHeaders, getCallerUser } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Require authenticated caller; reject anonymous IP blocking abuse
    const caller = await getCallerUser(req);
    if (!caller) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { action, user_id: bodyUserId } = await req.json();

    // Always derive IP from request headers — never trust client-supplied IP
    const ip_address =
      req.headers.get("cf-connecting-ip") ||
      (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
      req.headers.get("x-real-ip") ||
      "Unknown";

    // For check_login: force user_id to authenticated caller
    // For scan_all: require admin role
    let user_id = bodyUserId;
    if (action === "check_login") {
      user_id = caller.id;
    } else if (action === "scan_all") {
      const { data: isAdmin } = await supabase.rpc("has_role", {
        _user_id: caller.id, _role: "admin",
      });
      if (!isAdmin) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Action: check_login - called after each login to detect anomalies
    if (action === "check_login") {
      const alerts: string[] = [];
      const now = new Date();
      const last1h = new Date(now.getTime() - 60 * 60 * 1000).toISOString();
      const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

      // 1. Brute force: >5 failed logins in 1 hour from same IP
      const { count: failedFromIp } = await supabase
        .from("login_logs")
        .select("id", { count: "exact", head: true })
        .eq("ip_address", ip_address)
        .eq("status", "failed")
        .gte("created_at", last1h);

      if ((failedFromIp || 0) >= 5) {
        alerts.push(`Brute force detected: ${failedFromIp} failed logins from IP ${ip_address} in 1h`);
        // Auto-block IP
        const { data: existing } = await supabase
          .from("blocked_ips")
          .select("id")
          .eq("ip_address", ip_address)
          .maybeSingle();
        if (!existing) {
          await supabase.from("blocked_ips").insert({
            ip_address,
            reason: `Auto-blocked: ${failedFromIp} failed logins in 1 hour`,
          });
        }
      }

      // 2. Multiple IPs: user logged in from >3 different IPs in 24h
      if (user_id) {
        const { data: recentLogins } = await supabase
          .from("login_logs")
          .select("ip_address")
          .eq("user_id", user_id)
          .eq("status", "success")
          .gte("created_at", last24h);

        const uniqueIps = new Set((recentLogins || []).map((l: any) => l.ip_address).filter(Boolean));
        if (uniqueIps.size > 3) {
          alerts.push(`Suspicious: User logged in from ${uniqueIps.size} different IPs in 24h`);
        }

        // 3. Rapid spending: check if user spent >50% balance in 1 hour
        const { data: recentOrders } = await supabase
          .from("orders")
          .select("charge")
          .eq("user_id", user_id)
          .gte("created_at", last1h);

        const { data: profile } = await supabase
          .from("profiles")
          .select("balance, username")
          .eq("user_id", user_id)
          .maybeSingle();

        if (recentOrders && profile) {
          const totalSpent = recentOrders.reduce((s: number, o: any) => s + (o.charge || 0), 0);
          const currentBalance = profile.balance || 0;
          if (totalSpent > 0 && currentBalance > 0 && totalSpent > currentBalance * 0.5) {
            alerts.push(`Rapid spending: User ${profile.username} spent ${totalSpent.toLocaleString()} VND in 1h (balance: ${currentBalance.toLocaleString()})`);
          }
        }

        // 4. New device detection: check if this IP was seen before for this user
        const { count: ipHistory } = await supabase
          .from("login_logs")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user_id)
          .eq("ip_address", ip_address)
          .lt("created_at", last24h);

        if ((ipHistory || 0) === 0) {
          // First time from this IP - not high severity but worth noting
          const { count: totalLogins } = await supabase
            .from("login_logs")
            .select("id", { count: "exact", head: true })
            .eq("user_id", user_id)
            .eq("status", "success");

          if ((totalLogins || 0) > 5) {
            alerts.push(`New IP detected for established user: ${ip_address}`);
          }
        }
      }

      // Log all alerts as security events
      for (const alert of alerts) {
        const severity = alert.includes("Brute force") ? "critical" :
                        alert.includes("Rapid spending") ? "high" :
                        alert.includes("Suspicious") ? "medium" : "low";
        await supabase.from("security_events").insert({
          event_type: "fraud_detection",
          severity,
          description: alert,
          ip_address,
          user_id: user_id || null,
          metadata: { auto_detected: true, timestamp: now.toISOString() },
        });
      }

      return new Response(JSON.stringify({ alerts: alerts.length, details: alerts }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Action: scan_all - admin triggers full fraud scan
    if (action === "scan_all") {
      const now = new Date();
      const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
      const alerts: any[] = [];

      // Find IPs with many failed logins
      const { data: failedLogs } = await supabase
        .from("login_logs")
        .select("ip_address")
        .eq("status", "failed")
        .gte("created_at", last24h);

      const ipCounts: Record<string, number> = {};
      (failedLogs || []).forEach((l: any) => {
        if (l.ip_address) ipCounts[l.ip_address] = (ipCounts[l.ip_address] || 0) + 1;
      });

      for (const [ip, count] of Object.entries(ipCounts)) {
        if (count >= 3) {
          alerts.push({ type: "brute_force", ip, count, severity: count >= 5 ? "critical" : "medium" });
        }
      }

      // Find users with multiple IPs
      const { data: successLogs } = await supabase
        .from("login_logs")
        .select("user_id, ip_address")
        .eq("status", "success")
        .gte("created_at", last24h);

      const userIps: Record<string, Set<string>> = {};
      (successLogs || []).forEach((l: any) => {
        if (l.user_id && l.ip_address) {
          if (!userIps[l.user_id]) userIps[l.user_id] = new Set();
          userIps[l.user_id].add(l.ip_address);
        }
      });

      for (const [uid, ips] of Object.entries(userIps)) {
        if (ips.size > 3) {
          alerts.push({ type: "multiple_ips", user_id: uid, ip_count: ips.size, severity: "medium" });
        }
      }

      return new Response(JSON.stringify({ total_alerts: alerts.length, alerts }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

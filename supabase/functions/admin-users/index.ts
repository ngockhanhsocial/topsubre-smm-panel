import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  // Verify caller is admin
  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return jsonResponse({ error: "Unauthorized" }, 401);

  const { data: { user } } = await supabaseAdmin.auth.getUser(authHeader.replace("Bearer ", ""));
  if (!user) return jsonResponse({ error: "Unauthorized" }, 401);

  const { data: isAdmin } = await supabaseAdmin.rpc("has_role", { _user_id: user.id, _role: "admin" });
  if (!isAdmin) return jsonResponse({ error: "Forbidden" }, 403);

  const { action, user_id, amount, description, reason, ip_address, role, is_banned } = await req.json();

  try {
    if (action === "delete_user") {
      await supabaseAdmin.from("notifications").delete().eq("user_id", user_id);
      await supabaseAdmin.from("ticket_messages").delete().eq("user_id", user_id);
      await supabaseAdmin.from("tickets").delete().eq("user_id", user_id);
      await supabaseAdmin.from("orders").delete().eq("user_id", user_id);
      await supabaseAdmin.from("transactions").delete().eq("user_id", user_id);
      await supabaseAdmin.from("user_roles").delete().eq("user_id", user_id);
      await supabaseAdmin.from("profiles").delete().eq("user_id", user_id);
      
      const { error } = await supabaseAdmin.auth.admin.deleteUser(user_id);
      if (error) throw error;
      
      return jsonResponse({ success: true, message: "User deleted" });
    }

    if (action === "adjust_balance") {
      const adjustAmount = Number(amount);
      if (isNaN(adjustAmount) || adjustAmount === 0) return jsonResponse({ error: "Invalid amount" }, 400);

      const { data: profile } = await supabaseAdmin.from("profiles").select("balance").eq("user_id", user_id).single();
      if (!profile) return jsonResponse({ error: "User not found" }, 404);

      const balanceBefore = Number(profile.balance);
      const balanceAfter = balanceBefore + adjustAmount;
      if (balanceAfter < 0) return jsonResponse({ error: "Insufficient balance" }, 400);

      await supabaseAdmin.from("profiles").update({ balance: balanceAfter }).eq("user_id", user_id);
      await supabaseAdmin.from("transactions").insert({
        user_id,
        type: adjustAmount > 0 ? "admin_deposit" : "admin_deduct",
        amount: Math.abs(adjustAmount),
        balance_before: balanceBefore,
        balance_after: balanceAfter,
        status: "completed",
        description: description || (adjustAmount > 0 ? "Admin nạp tiền thủ công" : "Admin trừ tiền thủ công"),
        payment_method: "admin",
      });

      return jsonResponse({ success: true, balance_after: balanceAfter });
    }

    if (action === "block_ip") {
      const { error } = await supabaseAdmin.from("blocked_ips").upsert({
        ip_address,
        reason: reason || "Admin blocked",
        blocked_by: user.id,
        user_id: user_id || null,
      }, { onConflict: "ip_address" });
      if (error) throw error;
      return jsonResponse({ success: true });
    }

    if (action === "unblock_ip") {
      await supabaseAdmin.from("blocked_ips").delete().eq("ip_address", ip_address);
      return jsonResponse({ success: true });
    }

    if (action === "get_user_email") {
      const { data: { user: targetUser } } = await supabaseAdmin.auth.admin.getUserById(user_id);
      return jsonResponse({ email: targetUser?.email || "N/A", last_sign_in: targetUser?.last_sign_in_at });
    }

    if (action === "get_user_detail") {
      // Get auth user info
      const { data: { user: targetUser } } = await supabaseAdmin.auth.admin.getUserById(user_id);
      
      // Get roles
      const { data: roles } = await supabaseAdmin.from("user_roles").select("role").eq("user_id", user_id);
      
      // Get last login log
      const { data: lastLogin } = await supabaseAdmin
        .from("login_logs")
        .select("ip_address, user_agent, created_at")
        .eq("user_id", user_id)
        .order("created_at", { ascending: false })
        .limit(1);

      // Get 2FA status
      const { data: twoFa } = await supabaseAdmin
        .from("user_2fa")
        .select("is_enabled, created_at")
        .eq("user_id", user_id)
        .single();

      // Get total deposit & total spent
      const { data: depositSum } = await supabaseAdmin
        .rpc("get_user_total_deposit", { _user_id: user_id })
        .single();
      const { data: spentSum } = await supabaseAdmin
        .rpc("get_user_total_spent", { _user_id: user_id })
        .single();

      return jsonResponse({
        email: targetUser?.email || "N/A",
        last_sign_in: targetUser?.last_sign_in_at,
        created_at: targetUser?.created_at,
        roles: (roles || []).map((r: any) => r.role),
        last_login: lastLogin?.[0] || null,
        two_fa_enabled: twoFa?.is_enabled || false,
        total_deposit: depositSum || 0,
        total_spent: spentSum || 0,
      });
    }

    if (action === "update_role") {
      // Remove all existing roles
      await supabaseAdmin.from("user_roles").delete().eq("user_id", user_id);
      
      // Add new role if not 'user' (user = no role entry)
      if (role && role !== "user") {
        const { error } = await supabaseAdmin.from("user_roles").insert({
          user_id,
          role,
        });
        if (error) throw error;
      }
      
      return jsonResponse({ success: true });
    }

    if (action === "update_user_status") {
      const { error } = await supabaseAdmin
        .from("profiles")
        .update({ is_banned: is_banned })
        .eq("user_id", user_id);
      if (error) throw error;
      return jsonResponse({ success: true });
    }

    if (action === "reset_api_key") {
      const newKey = "smm_" + crypto.randomUUID().replace(/-/g, "");
      const { error } = await supabaseAdmin
        .from("profiles")
        .update({ api_key: newKey })
        .eq("user_id", user_id);
      if (error) throw error;
      return jsonResponse({ success: true, api_key: newKey });
    }

    if (action === "get_stats") {
      // Get admin count
      const { count: adminCount } = await supabaseAdmin
        .from("user_roles")
        .select("*", { count: "exact", head: true })
        .eq("role", "admin");

      return jsonResponse({ admin_count: adminCount || 0 });
    }

    return jsonResponse({ error: "Unknown action" }, 400);
  } catch (err: any) {
    return jsonResponse({ error: err.message }, 500);
  }
});

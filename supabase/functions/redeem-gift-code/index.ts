import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Verify user auth
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace("Bearer ", "");
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { code } = await req.json();
    if (!code || !code.trim()) {
      return new Response(JSON.stringify({ success: false, error: "Vui lòng nhập mã" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const codeUpper = code.trim().toUpperCase();

    // Check if user is blocked from attempts
    const { data: attempt } = await supabase
      .from("gift_code_attempts")
      .select("*")
      .eq("user_id", user.id)
      .single();

    if (attempt?.blocked_until) {
      const blockedUntil = new Date(attempt.blocked_until);
      if (blockedUntil > new Date()) {
        const remaining = Math.ceil((blockedUntil.getTime() - Date.now()) / 60000);
        return new Response(JSON.stringify({ 
          success: false, 
          error: `Bạn đã nhập sai quá 10 lần. Vui lòng thử lại sau ${remaining} phút.` 
        }), {
          status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      } else {
        // Reset attempts after block expires
        await supabase.from("gift_code_attempts")
          .update({ attempt_count: 0, blocked_until: null, last_attempt_at: new Date().toISOString() })
          .eq("user_id", user.id);
      }
    }

    // Find the code
    const { data: giftCode } = await supabase
      .from("gift_codes")
      .select("*")
      .eq("code", codeUpper)
      .eq("is_active", true)
      .single();

    if (!giftCode) {
      // Increment failed attempts
      if (attempt) {
        const newCount = (attempt.attempt_count || 0) + 1;
        const updateData: any = { attempt_count: newCount, last_attempt_at: new Date().toISOString() };
        if (newCount >= 10) {
          updateData.blocked_until = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        }
        await supabase.from("gift_code_attempts").update(updateData).eq("user_id", user.id);
      } else {
        await supabase.from("gift_code_attempts").insert({ user_id: user.id, attempt_count: 1 });
      }

      return new Response(JSON.stringify({ success: false, error: "Mã không hợp lệ hoặc đã hết hiệu lực" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check expiry
    if (giftCode.expires_at && new Date(giftCode.expires_at) < new Date()) {
      return new Response(JSON.stringify({ success: false, error: "Mã đã hết hạn" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check max uses
    if (giftCode.used_count >= giftCode.max_uses) {
      return new Response(JSON.stringify({ success: false, error: "Mã đã hết lượt sử dụng" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check if user already used this code
    const { data: existingUsage } = await supabase
      .from("gift_code_usages")
      .select("id")
      .eq("code_id", giftCode.id)
      .eq("user_id", user.id)
      .single();

    if (existingUsage) {
      return new Response(JSON.stringify({ success: false, error: "Bạn đã sử dụng mã này rồi" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get user profile
    const { data: profile } = await supabase
      .from("profiles")
      .select("user_id, balance")
      .eq("user_id", user.id)
      .single();

    if (!profile) {
      return new Response(JSON.stringify({ success: false, error: "Không tìm thấy tài khoản" }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let rewardAmount = 0;

    if (giftCode.type === "gift") {
      // Gift code: direct money amount
      rewardAmount = Number(giftCode.value);
    } else {
      // Discount code: percentage - this is applied at order time, not deposit
      // For now we'll just record usage, discount applied during ordering
      return new Response(JSON.stringify({ 
        success: false, 
        error: "Mã giảm giá được áp dụng khi đặt đơn hàng, không dùng ở đây." 
      }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (rewardAmount <= 0) {
      return new Response(JSON.stringify({ success: false, error: "Giá trị mã không hợp lệ" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // ATOMIC consume of gift code first (prevents concurrent over-redemption)
    const { data: consumed, error: consumeErr } = await supabase.rpc(
      "consume_gift_code",
      { p_code_id: giftCode.id },
    );
    if (consumeErr || !consumed) {
      return new Response(JSON.stringify({ success: false, error: "Mã đã hết lượt sử dụng" }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const balanceBefore = Number(profile.balance);
    const balanceAfter = balanceBefore + rewardAmount;

    // Credit balance
    const { error: updateErr } = await supabase
      .from("profiles")
      .update({ balance: balanceAfter })
      .eq("user_id", user.id);

    if (updateErr) {
      return new Response(JSON.stringify({ success: false, error: "Lỗi cập nhật số dư" }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Record transaction
    await supabase.from("transactions").insert({
      user_id: user.id,
      type: "deposit",
      amount: rewardAmount,
      balance_before: balanceBefore,
      balance_after: balanceAfter,
      status: "completed",
      payment_method: "gift_code",
      transaction_ref: `GIFT_${giftCode.code}`,
      description: `Áp dụng mã quà tặng: ${giftCode.code}`,
    });

    // Record usage
    await supabase.from("gift_code_usages").insert({
      code_id: giftCode.id,
      user_id: user.id,
      amount: rewardAmount,
    });

    // Reset failed attempts
    if (attempt) {
      await supabase.from("gift_code_attempts")
        .update({ attempt_count: 0, blocked_until: null })
        .eq("user_id", user.id);
    }

    // Create notification
    const formatVND = (n: number) => new Intl.NumberFormat("vi-VN").format(n);
    await supabase.from("notifications").insert({
      user_id: user.id,
      title: "Áp dụng mã quà tặng thành công",
      message: `Bạn đã nhận ${formatVND(rewardAmount)}₫ từ mã ${giftCode.code}. Số dư mới: ${formatVND(balanceAfter)}₫`,
      type: "success",
    });

    return new Response(JSON.stringify({
      success: true,
      amount: rewardAmount,
      balance_after: balanceAfter,
      message: `Đã nhận ${formatVND(rewardAmount)}₫ từ mã ${giftCode.code}`,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error("Redeem gift code error:", error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

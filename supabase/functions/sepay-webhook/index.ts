import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const TELEGRAM_API = "https://api.telegram.org/bot";

async function sendTelegramNotification(supabase: any, userId: string, message: string) {
  try {
    // Check if telegram deposit notifications are enabled
    const { data: setting } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "telegram_notify_deposit")
      .single();

    if (setting?.value === "false") return;

    // Get user telegram info
    const { data: profile } = await supabase
      .from("profiles")
      .select("telegram_chat_id, telegram_notifications")
      .eq("user_id", userId)
      .single();

    if (!profile?.telegram_chat_id || !profile?.telegram_notifications) return;

    const botToken = Deno.env.get("TELEGRAM_BOT_TOKEN");
    if (!botToken) return;

    await fetch(`${TELEGRAM_API}${botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: profile.telegram_chat_id,
        text: message,
        parse_mode: "HTML",
      }),
    });
  } catch (e) {
    console.error("Telegram notification error:", e);
  }
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Read API key ONLY from secrets (never from DB to avoid public exposure)
    const sepayApiKey = Deno.env.get("SEPAY_API_KEY") || "";

    // Validate API key from header (require key to be configured)
    const authHeader = req.headers.get("Authorization") || "";
    const apiKeyFromHeader = authHeader.replace("Apikey ", "").replace("Bearer ", "").trim();

    if (!sepayApiKey || apiKeyFromHeader !== sepayApiKey) {
      console.log("Invalid or missing API key");
      return new Response(JSON.stringify({ success: false, error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check if autobank is enabled
    const { data: autobankSetting } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "sepay_autobank_enabled")
      .single();

    if (autobankSetting?.value === "false") {
      return new Response(JSON.stringify({ success: false, error: "Autobank is disabled" }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    console.log("SEPAY webhook received:", JSON.stringify(body));

    const {
      id: sepayId,
      content,
      transferAmount,
      transferType,
    } = body;

    // Only process incoming transfers
    if (transferType !== "in") {
      return new Response(JSON.stringify({ success: true, message: "Ignored outgoing transfer" }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!transferAmount || transferAmount <= 0) {
      return new Response(JSON.stringify({ success: false, error: "Invalid amount" }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check duplicate transaction
    const { data: existingTx } = await supabase
      .from("transactions")
      .select("id")
      .eq("transaction_ref", `SEPAY_${sepayId}`)
      .single();

    if (existingTx) {
      return new Response(JSON.stringify({ success: true, message: "Transaction already processed" }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Get deposit syntax mode and syntax
    const [syntaxModeRes, syntaxRes] = await Promise.all([
      supabase.from("site_settings").select("value").eq("key", "deposit_syntax_mode").single(),
      supabase.from("site_settings").select("value").eq("key", "deposit_syntax").single(),
    ]);

    const syntaxMode = syntaxModeRes.data?.value || "classic";
    const depositSyntax = syntaxRes.data?.value || "NAP {username}";
    const contentNormalized = (content || "").toLowerCase().replace(/\s+/g, " ").trim();

    let profile: any = null;
    let profileErr: any = null;

    if (syntaxMode === "per_user") {
      // Per-user mode: match by deposit_content field
      console.log("Per-user mode: searching by deposit_content for:", contentNormalized);
      const { data, error } = await supabase
        .from("profiles")
        .select("user_id, balance, username, deposit_content")
        .not("deposit_content", "is", null)
        .neq("deposit_content", "");
      
      if (data && data.length > 0) {
        // Find the profile whose deposit_content matches the transfer content
        profile = data.find((p: any) => {
          const dc = (p.deposit_content || "").toLowerCase().trim();
          return dc && contentNormalized.includes(dc);
        });
      }
      if (!profile) profileErr = { message: "No matching deposit_content" };
    } else {
      // Classic mode: extract username from content using syntax
      const prefix = depositSyntax.replace("{username}", "").trim().toUpperCase();
      const contentUpper = (content || "").toUpperCase().replace(/\s+/g, " ");
      
      let username = "";
      if (prefix && contentUpper.includes(prefix)) {
        const idx = contentUpper.indexOf(prefix);
        const afterPrefix = (content || "").substring(idx + prefix.length).trim();
        username = afterPrefix.split(/\s+/)[0] || "";
      }

      if (username) {
        const result = await supabase
          .from("profiles")
          .select("user_id, balance, username")
          .ilike("username", username)
          .single();
        profile = result.data;
        profileErr = result.error;
      }
    }

    if (!profile) {
      console.log("User not found for content:", content);
      await supabase.from("transactions").insert({
        user_id: "00000000-0000-0000-0000-000000000000",
        type: "deposit",
        amount: transferAmount,
        balance_before: 0,
        balance_after: 0,
        status: "pending",
        payment_method: "sepay",
        transaction_ref: `SEPAY_${sepayId}`,
        description: `Auto deposit - No user found. Content: ${content}`,
      });
      
      return new Response(JSON.stringify({ success: true, message: "No user found, saved for manual review" }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }


    const balanceBefore = Number(profile.balance);
    const amount = Number(transferAmount);
    const balanceAfter = balanceBefore + amount;

    // Update user balance
    const { error: updateErr } = await supabase
      .from("profiles")
      .update({ balance: balanceAfter })
      .eq("user_id", profile.user_id);

    if (updateErr) {
      console.error("Failed to update balance:", updateErr);
      return new Response(JSON.stringify({ success: false, error: "Failed to update balance" }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Record transaction
    await supabase.from("transactions").insert({
      user_id: profile.user_id,
      type: "deposit",
      amount,
      balance_before: balanceBefore,
      balance_after: balanceAfter,
      status: "completed",
      payment_method: "sepay",
      transaction_ref: `SEPAY_${sepayId}`,
      description: `Auto deposit via SEPAY - ${content}`,
    });

    // Create in-app notification
    const formatVNDNotif = (n: number) => new Intl.NumberFormat("vi-VN").format(n);
    await supabase.from("notifications").insert({
      user_id: profile.user_id,
      title: "Nạp tiền thành công! 🎉",
      message: `Bạn đã nạp thành công ${formatVNDNotif(amount)}₫. Số dư mới: ${formatVNDNotif(balanceAfter)}₫\nChúc bạn ngày mới tốt lành! 🌟`,
      type: "deposit",
    });

    // Send Telegram notification with custom template
    const formatVND = (n: number) => new Intl.NumberFormat("vi-VN").format(n);

    // Get custom template
    const { data: templateSetting } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", "tg_template_deposit")
      .single();

    const defaultTemplate = `💰 <b>Nạp tiền thành công!</b>\n\nSố tiền: <b>+{amount}₫</b>\nSố dư trước: {balance_before}₫\nSố dư sau: <b>{balance_after}₫</b>\nPhương thức: SePay Auto\nNội dung: {content}`;
    const template = templateSetting?.value || defaultTemplate;

    const telegramMsg = template
      .replaceAll("{username}", profile.username || "")
      .replaceAll("{amount}", formatVND(amount))
      .replaceAll("{balance_before}", formatVND(balanceBefore))
      .replaceAll("{balance_after}", formatVND(balanceAfter))
      .replaceAll("{content}", content || "");

    await sendTelegramNotification(supabase, profile.user_id, telegramMsg);

    console.log(`Deposited ${amount} VND for user ${profile.username}. Balance: ${balanceBefore} -> ${balanceAfter}`);

    return new Response(JSON.stringify({ 
      success: true, 
      message: `Deposited ${amount} VND for user ${profile.username}` 
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error("SEPAY webhook error:", error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

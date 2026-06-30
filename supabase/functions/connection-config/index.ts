// Edge function: connection-config
// Admin-only. Tests SMTP, sends Telegram test message, sets Telegram webhook.
// Reads credentials from public.site_settings via service-role (never exposes
// telegram_bot_token / smtp_password to the client).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { SMTPClient } from "https://deno.land/x/denomailer@1.6.0/mod.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

async function loadSettings(admin: any, keys: string[]): Promise<Record<string, string>> {
  const { data, error } = await admin.from("site_settings").select("key,value").in("key", keys);
  if (error) throw new Error(error.message);
  const out: Record<string, string> = {};
  for (const r of (data || [])) out[r.key] = String(r.value ?? "");
  return out;
}

function telegramApiBase(server: string, token: string) {
  const s = (server || "official").toLowerCase();
  // Allow custom proxy/mirror by passing full https URL as 'server'
  if (s.startsWith("http")) return `${s.replace(/\/$/, "")}/bot${token}`;
  return `https://api.telegram.org/bot${token}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    // --- Auth: must be admin ---
    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) return json({ error: "Unauthorized" }, 401);

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) return json({ error: "Unauthorized" }, 401);

    const admin = createClient(SUPABASE_URL, SERVICE_KEY);
    const { data: isAdmin } = await admin.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });
    if (!isAdmin) return json({ error: "Forbidden — admin only" }, 403);

    const body = await req.json().catch(() => ({}));
    const action: string = body.action || "";

    // -------------- SMTP --------------
    if (action === "smtp_test") {
      const cfg = await loadSettings(admin, [
        "smtp_enabled", "smtp_host", "smtp_port", "smtp_encryption",
        "smtp_email", "smtp_password", "smtp_from_name",
      ]);
      const host = (cfg.smtp_host || "").trim();
      const port = Number(cfg.smtp_port) || 587;
      const enc = (cfg.smtp_encryption || "tls").toLowerCase();
      const email = (cfg.smtp_email || "").trim();
      const password = cfg.smtp_password || "";
      const fromName = cfg.smtp_from_name || "SMM Panel";
      const to = (body.to || email).trim();
      if (!host || !email || !password) {
        return json({ ok: false, error: "Thiếu cấu hình SMTP (host/email/password)" }, 400);
      }
      const client = new SMTPClient({
        connection: {
          hostname: host,
          port,
          tls: enc === "ssl" || port === 465,
          auth: { username: email, password },
        },
      });
      try {
        await client.send({
          from: `${fromName} <${email}>`,
          to,
          subject: "✅ SMTP Test — SMM Panel",
          content: "auto",
          html: `<p>Đây là email test cấu hình SMTP của <b>${fromName}</b>.</p><p>Nếu bạn nhận được email này, cấu hình SMTP đã hoạt động chính xác.</p>`,
        });
        await client.close();
        return json({ ok: true, sent_to: to });
      } catch (e: any) {
        try { await client.close(); } catch { /* ignore */ }
        return json({ ok: false, error: e?.message || String(e) }, 400);
      }
    }

    // -------------- Telegram --------------
    if (action === "telegram_test" || action === "telegram_get_me" || action === "telegram_set_webhook") {
      const cfg = await loadSettings(admin, [
        "telegram_bot_enabled", "telegram_bot_token", "telegram_bot_chat_id",
        "telegram_bot_username", "telegram_webhook_secret", "telegram_api_server",
      ]);
      const token = (cfg.telegram_bot_token || "").trim();
      if (!token) return json({ ok: false, error: "Chưa cấu hình Bot Token" }, 400);
      const base = telegramApiBase(cfg.telegram_api_server || "official", token);

      if (action === "telegram_get_me") {
        const r = await fetch(`${base}/getMe`);
        const j = await r.json();
        return json({ ok: r.ok && j.ok, result: j.result, error: j.description });
      }

      if (action === "telegram_test") {
        const chatId = (body.chat_id || cfg.telegram_bot_chat_id || "").trim();
        if (!chatId) return json({ ok: false, error: "Chưa có Chat ID" }, 400);
        const text = body.text || "✅ <b>Test Telegram Bot</b>\nKết nối thành công từ SMM Panel.";
        const r = await fetch(`${base}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
        });
        const j = await r.json();
        return json({ ok: r.ok && j.ok, result: j.result, error: j.description });
      }

      if (action === "telegram_set_webhook") {
        const url = (body.webhook_url || `${SUPABASE_URL}/functions/v1/telegram-bot`).trim();
        const secret = (cfg.telegram_webhook_secret || "").trim();
        const payload: any = { url, allowed_updates: ["message", "callback_query"] };
        if (secret) payload.secret_token = secret;
        const r = await fetch(`${base}/setWebhook`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const j = await r.json();
        return json({ ok: r.ok && j.ok, result: j.result, error: j.description, url });
      }
    }

    return json({ error: `Unknown action: ${action}` }, 400);
  } catch (e: any) {
    console.error("[connection-config] fatal", e);
    return json({ ok: false, error: e?.message || String(e) }, 500);
  }
});

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// TOTP implementation (RFC 6238)
function base32Encode(buffer: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += alphabet[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(encoded: string): Uint8Array {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = 0;
  let value = 0;
  const output: number[] = [];
  for (let i = 0; i < encoded.length; i++) {
    const idx = alphabet.indexOf(encoded[i].toUpperCase());
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(output);
}

async function generateHOTP(secret: Uint8Array, counter: bigint): Promise<string> {
  const counterBuffer = new ArrayBuffer(8);
  const view = new DataView(counterBuffer);
  view.setBigUint64(0, counter, false);

  const key = await crypto.subtle.importKey(
    "raw",
    secret,
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", key, counterBuffer);
  const hmac = new Uint8Array(signature);
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(code % 1000000).padStart(6, "0");
}

async function generateTOTP(secret: Uint8Array, timeStep = 30): Promise<string> {
  const counter = BigInt(Math.floor(Date.now() / 1000 / timeStep));
  return generateHOTP(secret, counter);
}

async function verifyTOTP(secret: Uint8Array, token: string, window = 1): Promise<boolean> {
  const timeStep = 30;
  const counter = BigInt(Math.floor(Date.now() / 1000 / timeStep));
  for (let i = -window; i <= window; i++) {
    const code = await generateHOTP(secret, counter + BigInt(i));
    if (code === token) return true;
  }
  return false;
}

function generateBackupCodes(count = 8): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const bytes = crypto.getRandomValues(new Uint8Array(4));
    const code = Array.from(bytes).map(b => b.toString(16).padStart(2, "0")).join("").toUpperCase();
    codes.push(code.substring(0, 8));
  }
  return codes;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { action, token } = await req.json();

    if (action === "setup") {
      // Generate new secret
      const secretBytes = crypto.getRandomValues(new Uint8Array(20));
      const secret = base32Encode(secretBytes);
      const backupCodes = generateBackupCodes();

      // Get user email for QR code
      const email = user.email || "user";

      // Fetch site name
      const adminClient = createClient(
        Deno.env.get("SUPABASE_URL")!,
        Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
      );
      const { data: siteData } = await adminClient
        .from("site_settings")
        .select("value")
        .eq("key", "site_name")
        .maybeSingle();
      const siteName = siteData?.value || "SMM Panel";

      // Save to DB (upsert)
      await supabase.from("user_2fa").upsert({
        user_id: user.id,
        secret,
        is_enabled: false,
        backup_codes: backupCodes,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });

      // Generate otpauth URI for QR code
      const otpauthUrl = `otpauth://totp/${encodeURIComponent(siteName)}:${encodeURIComponent(email)}?secret=${secret}&issuer=${encodeURIComponent(siteName)}&digits=6&period=30`;

      return new Response(JSON.stringify({
        secret,
        otpauth_url: otpauthUrl,
        backup_codes: backupCodes,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "verify") {
      if (!token || token.length !== 6) {
        return new Response(JSON.stringify({ error: "Mã OTP phải có 6 chữ số" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Get user's secret
      const { data: twofa } = await supabase
        .from("user_2fa")
        .select("secret")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!twofa?.secret) {
        return new Response(JSON.stringify({ error: "Chưa thiết lập 2FA" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const secretBytes = base32Decode(twofa.secret);
      const isValid = await verifyTOTP(secretBytes, token);

      if (isValid) {
        // Enable 2FA
        await supabase.from("user_2fa").update({
          is_enabled: true,
          verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }).eq("user_id", user.id);

        return new Response(JSON.stringify({ success: true, message: "2FA đã được kích hoạt!" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } else {
        return new Response(JSON.stringify({ error: "Mã OTP không hợp lệ" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    if (action === "validate") {
      // Validate OTP during login
      if (!token) {
        return new Response(JSON.stringify({ error: "Missing token" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: twofa } = await supabase
        .from("user_2fa")
        .select("secret, is_enabled, backup_codes")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!twofa?.is_enabled) {
        return new Response(JSON.stringify({ success: true, message: "2FA not enabled" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      // Check backup codes first
      if (twofa.backup_codes?.includes(token.toUpperCase())) {
        // Remove used backup code
        const remaining = twofa.backup_codes.filter((c: string) => c !== token.toUpperCase());
        await supabase.from("user_2fa").update({
          backup_codes: remaining,
          updated_at: new Date().toISOString(),
        }).eq("user_id", user.id);

        return new Response(JSON.stringify({ success: true, message: "Backup code accepted" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const secretBytes = base32Decode(twofa.secret);
      const isValid = await verifyTOTP(secretBytes, token);

      return new Response(JSON.stringify({
        success: isValid,
        error: isValid ? undefined : "Mã OTP không hợp lệ",
      }), {
        status: isValid ? 200 : 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "disable") {
      if (!token) {
        return new Response(JSON.stringify({ error: "Cần nhập mã OTP để tắt 2FA" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: twofa } = await supabase
        .from("user_2fa")
        .select("secret")
        .eq("user_id", user.id)
        .maybeSingle();

      if (!twofa?.secret) {
        return new Response(JSON.stringify({ error: "2FA chưa được thiết lập" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const secretBytes = base32Decode(twofa.secret);
      const isValid = await verifyTOTP(secretBytes, token);

      if (!isValid) {
        return new Response(JSON.stringify({ error: "Mã OTP không hợp lệ" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await supabase.from("user_2fa").delete().eq("user_id", user.id);

      return new Response(JSON.stringify({ success: true, message: "Đã tắt 2FA" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "status") {
      const { data: twofa } = await supabase
        .from("user_2fa")
        .select("is_enabled, verified_at, backup_codes")
        .eq("user_id", user.id)
        .maybeSingle();

      return new Response(JSON.stringify({
        enabled: !!twofa?.is_enabled,
        verified_at: twofa?.verified_at || null,
        backup_codes_remaining: twofa?.backup_codes?.length || 0,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

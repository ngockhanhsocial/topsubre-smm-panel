import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const adminDb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY") || "";
    const userClient = createClient(SUPABASE_URL, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      console.error("Auth error:", userError?.message);
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { messages, action } = await req.json();

    // Load ALL AI settings
    const settingsKeys = [
      "ai_support_enabled", "ai_support_system_prompt", "ai_support_greeting",
      "ai_can_check_orders", "ai_can_check_balance", "ai_can_check_services",
      "ai_support_model", "ai_support_temperature", "ai_support_max_tokens",
      "ai_support_max_context", "ai_support_knowledge_base", "ai_support_auto_ticket",
      "ai_support_response_style", "ai_support_fallback_message",
      "ai_support_max_messages_per_min", "ai_can_check_tickets", "ai_can_check_transactions",
      "ai_support_welcome_suggestions", "ai_support_bot_name",
    ];
    const { data: settingsData } = await adminDb.from("site_settings").select("key, value").in("key", settingsKeys);
    const s: Record<string, string> = {};
    (settingsData || []).forEach((row: any) => { s[row.key] = row.value; });

    if (s.ai_support_enabled === "false") {
      return new Response(JSON.stringify({ error: "AI Support is disabled" }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Greeting action
    if (action === "greeting") {
      const greeting = s.ai_support_greeting || "Xin chào! Tôi là trợ lý AI. Bạn cần hỗ trợ gì?";
      const suggestions = (s.ai_support_welcome_suggestions || "Kiểm tra đơn hàng,Danh sách dịch vụ,Cách nạp tiền?,Số dư tài khoản").split(",").map(x => x.trim()).filter(Boolean);
      const botName = s.ai_support_bot_name || "AI Hỗ trợ";
      return new Response(JSON.stringify({ message: greeting, suggestions, botName }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Rate limiting check
    const maxPerMin = parseInt(s.ai_support_max_messages_per_min || "10", 10);
    const oneMinAgo = new Date(Date.now() - 60000).toISOString();
    const { count } = await adminDb.from("ai_chat_messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .eq("role", "user")
      .gte("created_at", oneMinAgo);
    if ((count || 0) >= maxPerMin) {
      return new Response(JSON.stringify({ error: "Bạn đang gửi quá nhanh. Vui lòng chờ một chút." }), {
        status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Save user message to history
    const lastUserMsg = messages[messages.length - 1]?.content || "";
    await adminDb.from("ai_chat_messages").insert({
      user_id: user.id, role: "user", content: lastUserMsg,
    });

    // Build context data from database
    let contextData = "";

    // 1. Orders lookup
    if (s.ai_can_check_orders !== "false") {
      const uuidPattern = /[0-9a-f]{8}(-[0-9a-f]{4}){0,3}/gi;
      const potentialIds = lastUserMsg.match(uuidPattern) || [];

      for (const idFragment of potentialIds.slice(0, 5)) {
        const { data: orders } = await adminDb.from("orders")
          .select("id, status, charge, quantity, link, created_at, updated_at, service_id, remains, start_count")
          .or(`id.eq.${idFragment.length === 36 ? idFragment : '00000000-0000-0000-0000-000000000000'},id.like.${idFragment}%`)
          .eq("user_id", user.id).limit(3);

        if (orders?.length) {
          for (const order of orders) {
            let svcName = "N/A";
            if (order.service_id) {
              const { data: svc } = await adminDb.from("services").select("name").eq("id", order.service_id).single();
              if (svc) svcName = svc.name;
            }
            contextData += `\n[ĐƠN HÀNG] ID: ${order.id} | Status: ${order.status} | Dịch vụ: ${svcName} | SL: ${order.quantity} | Giá: ${order.charge} VND | Link: ${order.link} | Start: ${order.start_count || 'N/A'} | Remains: ${order.remains || 'N/A'} | Tạo: ${order.created_at} | Update: ${order.updated_at}`;
          }
        }
      }

      // Hash patterns
      const hashPattern = /#?([a-f0-9]{6,})/gi;
      let match;
      while ((match = hashPattern.exec(lastUserMsg)) !== null) {
        const fragment = match[1];
        const { data: orders } = await adminDb.from("orders")
          .select("id, status, charge, quantity, link, created_at, updated_at, service_id, remains, start_count")
          .like("id", `${fragment}%`).eq("user_id", user.id).limit(3);
        if (orders?.length) {
          for (const order of orders) {
            if (contextData.includes(order.id)) continue;
            let svcName = "N/A";
            if (order.service_id) {
              const { data: svc } = await adminDb.from("services").select("name").eq("id", order.service_id).single();
              if (svc) svcName = svc.name;
            }
            contextData += `\n[ĐƠN HÀNG] ID: ${order.id} | Status: ${order.status} | Dịch vụ: ${svcName} | SL: ${order.quantity} | Giá: ${order.charge} VND`;
          }
        }
      }

      // Recent orders
      if (/đơn hàng gần đây|recent|lịch sử|đơn gần đây|all orders/i.test(lastUserMsg)) {
        const { data: recentOrders } = await adminDb.from("orders")
          .select("id, status, charge, quantity, created_at, service_id")
          .eq("user_id", user.id).order("created_at", { ascending: false }).limit(5);
        if (recentOrders?.length) {
          contextData += "\n[ĐƠN HÀNG GẦN ĐÂY]";
          for (const o of recentOrders) {
            contextData += `\n- ID: ${o.id.substring(0, 8)}... | ${o.status} | ${o.charge} VND | ${o.created_at}`;
          }
        }
      }
    }

    // 2. Balance
    if (s.ai_can_check_balance !== "false" && /số dư|balance|tài khoản|tiền|account/i.test(lastUserMsg)) {
      const { data: profile } = await adminDb.from("profiles").select("balance, username, total_points").eq("user_id", user.id).single();
      if (profile) {
        contextData += `\n[SỐ DƯ] Username: ${profile.username} | Balance: ${profile.balance} VND | Points: ${profile.total_points}`;
      }
    }

    // 3. Services
    if (s.ai_can_check_services !== "false" && /dịch vụ|service|server|giá|price|mua/i.test(lastUserMsg)) {
      const { data: services } = await adminDb.from("services")
        .select("id, name, price_per_1000, min_quantity, max_quantity, server_status, description")
        .eq("is_active", true).limit(20);
      if (services?.length) {
        contextData += "\n[DỊCH VỤ]";
        for (const sv of services) {
          contextData += `\n- ${sv.name} | ${sv.price_per_1000}/1000 | Min: ${sv.min_quantity} | Max: ${sv.max_quantity} | ${sv.server_status}`;
        }
      }
    }

    // 4. Tickets
    if (s.ai_can_check_tickets !== "false" && /ticket|hỗ trợ|yêu cầu|khiếu nại/i.test(lastUserMsg)) {
      const { data: tickets } = await adminDb.from("tickets")
        .select("id, subject, status, priority, created_at")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(5);
      if (tickets?.length) {
        contextData += "\n[TICKET HỖ TRỢ]";
        for (const t of tickets) {
          contextData += `\n- #${t.id.substring(0, 8)} | ${t.subject} | ${t.status} | ${t.priority} | ${t.created_at}`;
        }
      }
    }

    // 5. Transactions
    if (s.ai_can_check_transactions !== "false" && /giao dịch|transaction|nạp tiền|lịch sử thanh toán|deposit/i.test(lastUserMsg)) {
      const { data: txns } = await adminDb.from("transactions")
        .select("id, type, amount, status, created_at, payment_method")
        .eq("user_id", user.id).order("created_at", { ascending: false }).limit(5);
      if (txns?.length) {
        contextData += "\n[GIAO DỊCH GẦN ĐÂY]";
        for (const tx of txns) {
          contextData += `\n- ${tx.type} | ${tx.amount} VND | ${tx.status} | ${tx.payment_method || 'N/A'} | ${tx.created_at}`;
        }
      }
    }

    // Build system prompt
    const defaultPrompt = `Bạn là trợ lý AI hỗ trợ khách hàng của hệ thống SMM Panel.

NHIỆM VỤ: Hỗ trợ tra cứu đơn hàng, giải đáp dịch vụ, hướng dẫn nạp tiền, xử lý khiếu nại ban đầu.

QUY TẮC:
- Trả lời tiếng Việt, thân thiện, chuyên nghiệp
- Phân tích dữ liệu đơn hàng rõ ràng
- Status: completed=hoàn thành, processing=đang xử lý, pending=chờ, cancelled=hủy, partial=một phần
- Không tiết lộ thông tin nội bộ
- Hướng dẫn tạo ticket nếu không giải quyết được
- Format bảng khi nhiều dữ liệu
- Dùng markdown để format câu trả lời`;

    let systemPrompt = s.ai_support_system_prompt || defaultPrompt;

    // Append response style instruction
    const style = s.ai_support_response_style || "friendly";
    const styleInstructions: Record<string, string> = {
      friendly: "\n\nPHONG CÁCH: Thân thiện, gần gũi. Dùng emoji phù hợp. Gọi khách hàng là 'bạn'.",
      professional: "\n\nPHONG CÁCH: Chuyên nghiệp, trang trọng. Không dùng emoji. Gọi khách hàng là 'Quý khách'.",
      concise: "\n\nPHONG CÁCH: Trả lời ngắn gọn nhất có thể. Chỉ thông tin cốt lõi. Tối đa 3 câu.",
      detailed: "\n\nPHONG CÁCH: Giải thích chi tiết, kỹ lưỡng. Cung cấp thêm thông tin hữu ích liên quan.",
    };
    systemPrompt += styleInstructions[style] || styleInstructions.friendly;

    // Append auto-ticket instruction
    if (s.ai_support_auto_ticket !== "false") {
      systemPrompt += "\n\nKhi phát hiện vấn đề phức tạp (lỗi đơn, hoàn tiền, khiếu nại), hãy gợi ý: 'Bạn có thể tạo ticket hỗ trợ tại mục **Hỗ trợ** → **Tạo ticket** để được nhân viên xử lý nhanh nhất.'";
    }

    // Append knowledge base
    const kb = s.ai_support_knowledge_base;
    if (kb && kb.trim()) {
      systemPrompt += `\n\n--- KIẾN THỨC BỔ SUNG ---\n${kb}\n--- HẾT ---`;
    }

    // Append context data
    if (contextData) {
      systemPrompt += `\n\n--- DỮ LIỆU HỆ THỐNG ---${contextData}\n--- HẾT DỮ LIỆU ---\nDựa trên dữ liệu trên để trả lời chính xác.`;
    }

    const model = s.ai_support_model || "google/gemini-2.5-flash";
    const maxTokens = parseInt(s.ai_support_max_tokens || "4096", 10);
    const maxContext = parseInt(s.ai_support_max_context || "20", 10);

    // Build request — skip temperature entirely to avoid model compatibility issues
    const requestBody: any = {
      model,
      max_completion_tokens: maxTokens,
      messages: [
        { role: "system", content: systemPrompt },
        ...messages.slice(-maxContext),
      ],
      stream: true,
    };

    let response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    // If 400, retry without max_completion_tokens (some models don't support it)
    if (response.status === 400) {
      const errText = await response.text();
      console.error("AI gateway 400:", errText);
      if (errText.includes("max_completion_tokens") || errText.includes("max_tokens")) {
        delete requestBody.max_completion_tokens;
        response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        });
      }
    }

    if (!response.ok) {
      const fallback = s.ai_support_fallback_message || "Xin lỗi, hệ thống AI đang bận. Vui lòng tạo ticket hỗ trợ.";
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Hệ thống AI đang bận, vui lòng thử lại sau." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: fallback }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("ai-support-chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

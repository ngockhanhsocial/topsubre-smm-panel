import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, requireAdmin } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const { error: authError } = await requireAdmin(req);
  if (authError) return authError;

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const { template_type, variables, label } = await req.json();

    if (!template_type || !variables) {
      return new Response(JSON.stringify({ error: "Missing template_type or variables" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const prompt = `Bạn là chuyên gia viết nội dung thông báo Telegram cho hệ thống SMM Panel (dịch vụ tăng tương tác mạng xã hội).

Hãy tạo một template thông báo Telegram cho: "${label}"

Yêu cầu:
- Sử dụng HTML format cho Telegram (chỉ dùng <b>, <i>, <code>, <u>, <s>, <a>)
- Sử dụng emoji phù hợp để nội dung sinh động
- Nội dung ngắn gọn, chuyên nghiệp, dễ đọc trên mobile
- Viết bằng tiếng Việt
- BẮT BUỘC sử dụng các biến placeholder sau: ${variables}
- Mỗi biến phải được đặt trong dấu ngoặc nhọn, ví dụ: {username}
- Đảm bảo tất cả biến đều được sử dụng trong template
- Trả về CHỈ nội dung template, không giải thích gì thêm
- Sử dụng \\n cho xuống dòng`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: "Bạn là AI chuyên tạo template thông báo Telegram cho SMM Panel. Chỉ trả về nội dung template, không giải thích." },
          { role: "user", content: prompt },
        ],
        max_tokens: 500,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`AI Gateway error [${response.status}]: ${errText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim() || "";

    return new Response(JSON.stringify({ success: true, content }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error generating template:", error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

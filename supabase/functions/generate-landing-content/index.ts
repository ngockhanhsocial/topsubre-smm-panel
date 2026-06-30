import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, requireAdmin } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const { error: authError } = await requireAdmin(req);
  if (authError) return authError;

  try {
    const { serviceName, platformName, categoryName, language } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const systemPrompt = `Bạn là chuyên gia SEO và content marketing cho các dịch vụ mạng xã hội (SMM Panel) tại Việt Nam. 
Nhiệm vụ: Tạo nội dung landing page chuyên nghiệp, tối ưu SEO, thu hút người dùng.
Luôn viết bằng tiếng Việt. Sử dụng từ khóa tự nhiên, không nhồi nhét.
Nội dung phải thực tế, chuyên nghiệp và có tính thuyết phục cao.`;

    const userPrompt = `Tạo nội dung landing page cho dịch vụ: "${serviceName}"
${platformName ? `Nền tảng: ${platformName}` : ""}
${categoryName ? `Danh mục: ${categoryName}` : ""}

Hãy trả về JSON với cấu trúc sau (không markdown, chỉ JSON thuần):
{
  "hero_title": "Tiêu đề hero hấp dẫn, có từ khóa chính (tối đa 80 ký tự)",
  "hero_description": "Mô tả ngắn gọn, thuyết phục (tối đa 200 ký tự)", 
  "meta_title": "Title SEO tối ưu (tối đa 60 ký tự)",
  "meta_description": "Meta description SEO (tối đa 160 ký tự)",
  "content": "Nội dung HTML chi tiết với các section: <h2>Tại sao chọn dịch vụ này?</h2>... <h2>Lợi ích</h2>... <h2>Cách sử dụng</h2>... <h2>Cam kết chất lượng</h2>... Dùng <ul><li>, <strong>, <p> tags. Tối thiểu 500 từ.",
  "features": ["Tính năng 1", "Tính năng 2", "Tính năng 3", "Tính năng 4", "Tính năng 5", "Tính năng 6"],
  "faqs": [
    {"q": "Câu hỏi 1?", "a": "Trả lời 1"},
    {"q": "Câu hỏi 2?", "a": "Trả lời 2"},
    {"q": "Câu hỏi 3?", "a": "Trả lời 3"}
  ]
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "generate_landing_content",
              description: "Generate SEO-optimized landing page content",
              parameters: {
                type: "object",
                properties: {
                  hero_title: { type: "string" },
                  hero_description: { type: "string" },
                  meta_title: { type: "string" },
                  meta_description: { type: "string" },
                  content: { type: "string" },
                  features: { type: "array", items: { type: "string" } },
                  faqs: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        q: { type: "string" },
                        a: { type: "string" },
                      },
                      required: ["q", "a"],
                    },
                  },
                },
                required: ["hero_title", "hero_description", "meta_title", "meta_description", "content", "features", "faqs"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "generate_landing_content" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Quá nhiều yêu cầu, vui lòng thử lại sau." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Hết credits AI, vui lòng nạp thêm." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      throw new Error("AI gateway error");
    }

    const data = await response.json();
    const toolCall = data.choices?.[0]?.message?.tool_calls?.[0];
    
    let result;
    if (toolCall?.function?.arguments) {
      result = JSON.parse(toolCall.function.arguments);
    } else {
      // Fallback: parse from content
      const content = data.choices?.[0]?.message?.content || "";
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("Could not parse AI response");
      }
    }

    return new Response(JSON.stringify({ success: true, data: result }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("generate-landing-content error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});

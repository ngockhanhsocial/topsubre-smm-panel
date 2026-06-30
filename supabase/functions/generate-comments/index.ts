import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders, requireAdmin } from "../_shared/auth.ts";

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const { error: authError } = await requireAdmin(req);
  if (authError) return authError;

  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY is not configured" }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { topic, count, language, style, context } = await req.json();

    if (!topic || !count) {
      return new Response(JSON.stringify({ error: "Missing required fields: topic, count" }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const numComments = Math.min(Math.max(parseInt(count) || 5, 1), 50);
    const lang = language || "vi";
    const commentStyle = style || "natural";

    const styleInstructions: Record<string, string> = {
      natural: "Viết bình luận tự nhiên, đa dạng như người thật, có cảm xúc, không lặp lại khuôn mẫu.",
      positive: "Viết bình luận tích cực, khen ngợi, ủng hộ, thể hiện sự hài lòng.",
      question: "Viết bình luận dưới dạng câu hỏi tò mò, quan tâm về nội dung.",
      funny: "Viết bình luận hài hước, vui vẻ, dí dỏm nhưng không quá lố.",
      short: "Viết bình luận rất ngắn gọn (1-5 từ), kiểu react nhanh.",
      detailed: "Viết bình luận chi tiết, có phân tích, nhận xét sâu sắc về nội dung.",
    };

    const systemPrompt = `Bạn là một chuyên gia tạo bình luận mạng xã hội chuyên nghiệp.
Nhiệm vụ: Tạo ${numComments} bình luận ${lang === "vi" ? "tiếng Việt" : lang === "en" ? "tiếng Anh" : `ngôn ngữ: ${lang}`}.
${styleInstructions[commentStyle] || styleInstructions.natural}

Quy tắc quan trọng:
- Mỗi bình luận phải KHÁC NHAU hoàn toàn về cách diễn đạt
- Dùng ngôn ngữ tự nhiên như người dùng mạng xã hội thực sự
- Có thể dùng emoji phù hợp (không quá nhiều)
- Không viết giống bot, không lặp khuôn mẫu
- Độ dài bình luận đa dạng (ngắn, vừa, dài)
- Một số có thể viết tắt, dùng tiếng lóng nhẹ cho tự nhiên`;

    const userPrompt = `Tạo ${numComments} bình luận cho nội dung: "${topic}"${context ? `\nThông tin thêm: ${context}` : ""}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "return_comments",
              description: "Return generated comments as structured data",
              parameters: {
                type: "object",
                properties: {
                  comments: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        text: { type: "string", description: "The comment text" },
                      },
                      required: ["text"],
                      additionalProperties: false,
                    },
                  },
                },
                required: ["comments"],
                additionalProperties: false,
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "return_comments" } },
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Hệ thống đang bận, vui lòng thử lại sau giây lát." }), {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Đã hết lượt sử dụng AI, vui lòng liên hệ admin." }), {
          status: 402,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const text = await response.text();
      console.error("AI gateway error:", response.status, text);
      return new Response(JSON.stringify({ error: "Lỗi kết nối AI" }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const result = await response.json();

    // Extract tool call result
    const toolCall = result.choices?.[0]?.message?.tool_calls?.[0];
    if (toolCall?.function?.arguments) {
      const parsed = JSON.parse(toolCall.function.arguments);
      return new Response(JSON.stringify({ comments: parsed.comments }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fallback: try to parse content as text
    const content = result.choices?.[0]?.message?.content || "";
    const lines = content.split("\n").filter((l: string) => l.trim()).map((l: string) => ({
      text: l.replace(/^\d+[\.\)]\s*/, "").replace(/^[-•]\s*/, "").trim(),
    }));

    return new Response(JSON.stringify({ comments: lines }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error("generate-comments error:", error);
    return new Response(JSON.stringify({ error: error.message || "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

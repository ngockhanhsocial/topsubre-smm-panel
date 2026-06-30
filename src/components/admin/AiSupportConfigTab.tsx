import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Save, Bot, Shield, Sparkles, Eye, EyeOff, MessageSquare, Zap, Brain, Settings2, BookOpen, ThumbsUp } from "lucide-react";
import { toast } from "sonner";

const AI_KEYS = [
  "ai_support_enabled",
  "ai_support_system_prompt",
  "ai_support_greeting",
  "ai_can_check_orders",
  "ai_can_check_balance",
  "ai_can_check_services",
  "ai_support_model",
  "ai_support_visible",
  // New advanced settings
  "ai_support_temperature",
  "ai_support_max_tokens",
  "ai_support_max_context",
  "ai_support_knowledge_base",
  "ai_support_auto_ticket",
  "ai_support_response_style",
  "ai_support_fallback_message",
  "ai_support_max_messages_per_min",
  "ai_can_check_tickets",
  "ai_can_check_transactions",
  "ai_support_welcome_suggestions",
  "ai_support_enable_rating",
  "ai_support_bot_name",
  "ai_support_bot_avatar",
];

const MODELS = [
  { value: "google/gemini-3-flash-preview", label: "Gemini 3 Flash (Nhanh nhất)", desc: "Phản hồi nhanh, phù hợp hỗ trợ cơ bản" },
  { value: "google/gemini-2.5-flash", label: "Gemini 2.5 Flash (Cân bằng)", desc: "Tốc độ tốt, reasoning khá" },
  { value: "google/gemini-2.5-pro", label: "Gemini 2.5 Pro (Mạnh nhất)", desc: "Reasoning mạnh nhất, xử lý phức tạp" },
  { value: "google/gemini-3.1-pro-preview", label: "Gemini 3.1 Pro (Preview)", desc: "Thế hệ mới nhất, reasoning nâng cao" },
  { value: "openai/gpt-5-mini", label: "GPT-5 Mini", desc: "Cân bằng chi phí và chất lượng" },
  { value: "openai/gpt-5-nano", label: "GPT-5 Nano (Tiết kiệm)", desc: "Tiết kiệm nhất, tác vụ đơn giản" },
  { value: "openai/gpt-5", label: "GPT-5 (Premium)", desc: "Mạnh nhất OpenAI, chính xác cao" },
];

const RESPONSE_STYLES = [
  { value: "friendly", label: "Thân thiện", desc: "Gần gũi, vui vẻ, dùng emoji" },
  { value: "professional", label: "Chuyên nghiệp", desc: "Trang trọng, rõ ràng, lịch sự" },
  { value: "concise", label: "Ngắn gọn", desc: "Trả lời ngắn nhất có thể" },
  { value: "detailed", label: "Chi tiết", desc: "Giải thích kỹ lưỡng, nhiều thông tin" },
];

const DEFAULT_PROMPT = `Bạn là trợ lý AI hỗ trợ khách hàng của hệ thống SMM Panel (tăng tương tác mạng xã hội). 

NHIỆM VỤ:
- Hỗ trợ khách hàng tra cứu trạng thái đơn hàng theo ID/mã đơn
- Giải đáp thắc mắc về dịch vụ, giá cả, cách sử dụng
- Hướng dẫn nạp tiền, đặt đơn
- Xử lý khiếu nại ban đầu, hướng dẫn tạo ticket hỗ trợ nếu cần

QUY TẮC:
- Trả lời bằng tiếng Việt, thân thiện, chuyên nghiệp
- Khi có dữ liệu đơn hàng, phân tích và giải thích rõ ràng trạng thái
- Không tiết lộ thông tin nội bộ hệ thống, nhà cung cấp API
- Nếu không thể giải quyết, hướng dẫn tạo ticket hỗ trợ
- Giữ câu trả lời ngắn gọn, dễ hiểu`;

const DEFAULT_GREETING = "Xin chào! Tôi là trợ lý AI hỗ trợ khách hàng. Bạn có thể hỏi tôi về trạng thái đơn hàng, dịch vụ, hoặc bất kỳ vấn đề nào cần hỗ trợ.";

const DEFAULT_FALLBACK = "Xin lỗi, tôi không thể xử lý yêu cầu này. Vui lòng tạo ticket hỗ trợ để được nhân viên hỗ trợ trực tiếp.";

const DEFAULT_SUGGESTIONS = "Kiểm tra đơn hàng,Danh sách dịch vụ,Cách nạp tiền?,Số dư tài khoản,Tạo ticket hỗ trợ";

export default function AiSupportConfigTab() {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadSettings(); }, []);

  const loadSettings = async () => {
    const { data } = await supabase.from("site_settings").select("key, value").in("key", AI_KEYS);
    const map: Record<string, string> = {};
    (data || []).forEach((s) => { map[s.key] = s.value; });
    setSettings(map);
  };

  const get = (key: string, def = "") => settings[key] ?? def;
  const set = (key: string, value: string) => setSettings(prev => ({ ...prev, [key]: value }));

  const save = async () => {
    setSaving(true);
    try {
      for (const key of AI_KEYS) {
        if (settings[key] !== undefined) {
          await supabase.from("site_settings").upsert({ key, value: settings[key] }, { onConflict: "key" });
        }
      }
      toast.success("Đã lưu cấu hình AI");
    } catch {
      toast.error("Lỗi lưu cấu hình");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Main toggle */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Sparkles className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-base">AI Chatbot Hỗ trợ</CardTitle>
                <CardDescription>Chatbot AI tự động chăm sóc khách hàng thông minh</CardDescription>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant={get("ai_support_enabled", "true") === "true" ? "default" : "secondary"}>
                {get("ai_support_enabled", "true") === "true" ? "Đang bật" : "Đã tắt"}
              </Badge>
              <Switch
                checked={get("ai_support_enabled", "true") === "true"}
                onCheckedChange={(v) => set("ai_support_enabled", v ? "true" : "false")}
              />
            </div>
          </div>
        </CardHeader>
      </Card>

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="general" className="text-xs"><Settings2 className="h-3.5 w-3.5 mr-1" />Tổng quan</TabsTrigger>
          <TabsTrigger value="model" className="text-xs"><Brain className="h-3.5 w-3.5 mr-1" />Model & Tuning</TabsTrigger>
          <TabsTrigger value="permissions" className="text-xs"><Shield className="h-3.5 w-3.5 mr-1" />Phân quyền</TabsTrigger>
          <TabsTrigger value="advanced" className="text-xs"><Zap className="h-3.5 w-3.5 mr-1" />Nâng cao</TabsTrigger>
        </TabsList>

        {/* ===== TAB: GENERAL ===== */}
        <TabsContent value="general" className="space-y-4 mt-4">
          {/* Visibility & Bot identity */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                {get("ai_support_visible", "true") === "true" ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                <CardTitle className="text-sm">Hiển thị & Nhận diện</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Hiện AI Hỗ trợ cho người dùng</p>
                  <p className="text-xs text-muted-foreground">Ẩn/hiện tab AI trong trang Hỗ trợ</p>
                </div>
                <Switch
                  checked={get("ai_support_visible", "true") === "true"}
                  onCheckedChange={(v) => set("ai_support_visible", v ? "true" : "false")}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Tên Bot</Label>
                  <Input
                    value={get("ai_support_bot_name", "AI Hỗ trợ")}
                    onChange={(e) => set("ai_support_bot_name", e.target.value)}
                    placeholder="AI Hỗ trợ"
                    className="text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Avatar URL (tùy chọn)</Label>
                  <Input
                    value={get("ai_support_bot_avatar", "")}
                    onChange={(e) => set("ai_support_bot_avatar", e.target.value)}
                    placeholder="https://..."
                    className="text-sm"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Greeting */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                <CardTitle className="text-sm">Lời chào & Gợi ý nhanh</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Lời chào mở đầu</Label>
                <Textarea
                  value={get("ai_support_greeting", DEFAULT_GREETING)}
                  onChange={(e) => set("ai_support_greeting", e.target.value)}
                  rows={3}
                  placeholder={DEFAULT_GREETING}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Gợi ý nhanh (phân cách bằng dấu phẩy)</Label>
                <Input
                  value={get("ai_support_welcome_suggestions", DEFAULT_SUGGESTIONS)}
                  onChange={(e) => set("ai_support_welcome_suggestions", e.target.value)}
                  placeholder={DEFAULT_SUGGESTIONS}
                  className="text-sm"
                />
                <p className="text-[10px] text-muted-foreground">Hiển thị dưới dạng nút bấm nhanh khi mở chat</p>
              </div>
            </CardContent>
          </Card>

          {/* System prompt */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Bot className="h-4 w-4" />
                <CardTitle className="text-sm">System Prompt (Huấn luyện AI)</CardTitle>
              </div>
              <CardDescription>Prompt chính định hướng cách AI phản hồi</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                value={get("ai_support_system_prompt", DEFAULT_PROMPT)}
                onChange={(e) => set("ai_support_system_prompt", e.target.value)}
                rows={12}
                className="font-mono text-xs"
                placeholder={DEFAULT_PROMPT}
              />
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===== TAB: MODEL & TUNING ===== */}
        <TabsContent value="model" className="space-y-4 mt-4">
          {/* Model selection */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Brain className="h-4 w-4" />
                <CardTitle className="text-sm">Model AI</CardTitle>
              </div>
              <CardDescription>Chọn model phù hợp với nhu cầu: tốc độ vs chất lượng</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Select value={get("ai_support_model", "google/gemini-3-flash-preview")} onValueChange={(v) => set("ai_support_model", v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODELS.map(m => (
                    <SelectItem key={m.value} value={m.value}>
                      <div className="flex flex-col">
                        <span>{m.label}</span>
                        <span className="text-[10px] text-muted-foreground">{m.desc}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Temperature */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Zap className="h-4 w-4" />
                  <CardTitle className="text-sm">Temperature (Độ sáng tạo)</CardTitle>
                </div>
                <Badge variant="outline" className="font-mono text-xs">
                  {parseFloat(get("ai_support_temperature", "0.3")).toFixed(1)}
                </Badge>
              </div>
              <CardDescription>Thấp = chính xác, cao = sáng tạo hơn</CardDescription>
            </CardHeader>
            <CardContent>
              <Slider
                value={[parseFloat(get("ai_support_temperature", "0.3"))]}
                onValueChange={([v]) => set("ai_support_temperature", v.toString())}
                min={0}
                max={1.5}
                step={0.1}
                className="w-full"
              />
              <div className="flex justify-between mt-1">
                <span className="text-[10px] text-muted-foreground">0 - Chính xác tuyệt đối</span>
                <span className="text-[10px] text-muted-foreground">1.5 - Rất sáng tạo</span>
              </div>
            </CardContent>
          </Card>

          {/* Max tokens & Context */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Settings2 className="h-4 w-4" />
                <CardTitle className="text-sm">Giới hạn phản hồi</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label className="text-xs">Max Tokens (độ dài phản hồi)</Label>
                  <Input
                    type="number"
                    value={get("ai_support_max_tokens", "1024")}
                    onChange={(e) => set("ai_support_max_tokens", e.target.value)}
                    min={128}
                    max={4096}
                    className="text-sm"
                  />
                  <p className="text-[10px] text-muted-foreground">128 - 4096 tokens</p>
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs">Số tin nhắn ngữ cảnh</Label>
                  <Input
                    type="number"
                    value={get("ai_support_max_context", "20")}
                    onChange={(e) => set("ai_support_max_context", e.target.value)}
                    min={4}
                    max={50}
                    className="text-sm"
                  />
                  <p className="text-[10px] text-muted-foreground">Số tin nhắn trước đó AI nhớ</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Response style */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <MessageSquare className="h-4 w-4" />
                <CardTitle className="text-sm">Phong cách phản hồi</CardTitle>
              </div>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-2">
                {RESPONSE_STYLES.map(s => (
                  <button
                    key={s.value}
                    onClick={() => set("ai_support_response_style", s.value)}
                    className={`p-3 rounded-lg border text-left transition-all ${
                      get("ai_support_response_style", "friendly") === s.value
                        ? "border-primary bg-primary/5 ring-1 ring-primary"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <p className="text-sm font-medium">{s.label}</p>
                    <p className="text-[10px] text-muted-foreground">{s.desc}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===== TAB: PERMISSIONS ===== */}
        <TabsContent value="permissions" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                <CardTitle className="text-sm">Phân quyền truy cập dữ liệu</CardTitle>
              </div>
              <CardDescription>Cho phép AI truy cập dữ liệu nào để hỗ trợ khách hàng</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { key: "ai_can_check_orders", label: "Tra cứu đơn hàng", desc: "AI có thể tra cứu trạng thái đơn hàng theo ID", icon: "📦" },
                { key: "ai_can_check_balance", label: "Xem số dư", desc: "AI có thể xem số dư tài khoản người dùng", icon: "💰" },
                { key: "ai_can_check_services", label: "Xem dịch vụ", desc: "AI có thể tra cứu danh sách dịch vụ & giá", icon: "🛒" },
                { key: "ai_can_check_tickets", label: "Xem ticket hỗ trợ", desc: "AI có thể tra cứu trạng thái ticket của người dùng", icon: "🎫" },
                { key: "ai_can_check_transactions", label: "Xem lịch sử giao dịch", desc: "AI có thể xem lịch sử nạp tiền, thanh toán", icon: "📊" },
              ].map(item => (
                <div key={item.key} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{item.icon}</span>
                    <div>
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="text-xs text-muted-foreground">{item.desc}</p>
                    </div>
                  </div>
                  <Switch
                    checked={get(item.key, "true") === "true"}
                    onCheckedChange={(v) => set(item.key, v ? "true" : "false")}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ===== TAB: ADVANCED ===== */}
        <TabsContent value="advanced" className="space-y-4 mt-4">
          {/* Knowledge base */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4" />
                <CardTitle className="text-sm">Knowledge Base (Cơ sở kiến thức)</CardTitle>
              </div>
              <CardDescription>Thêm thông tin riêng để AI hiểu rõ hơn về dịch vụ của bạn</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                value={get("ai_support_knowledge_base", "")}
                onChange={(e) => set("ai_support_knowledge_base", e.target.value)}
                rows={8}
                className="font-mono text-xs"
                placeholder={`Ví dụ:\n- Thời gian xử lý đơn hàng trung bình: 5-30 phút\n- Dịch vụ Like Facebook giá từ 10đ/like\n- Nạp tiền tối thiểu 10.000 VND\n- Hỗ trợ qua Zalo: 0909xxx\n- Giờ làm việc: 8h-22h hàng ngày`}
              />
              <p className="text-[10px] text-muted-foreground mt-1">Thông tin này sẽ được đính kèm vào system prompt để AI tham khảo</p>
            </CardContent>
          </Card>

          {/* Auto ticket */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4" />
                <CardTitle className="text-sm">Tự động hóa</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Tự động gợi ý tạo ticket</p>
                  <p className="text-xs text-muted-foreground">Khi AI phát hiện vấn đề phức tạp, tự động gợi ý tạo ticket</p>
                </div>
                <Switch
                  checked={get("ai_support_auto_ticket", "true") === "true"}
                  onCheckedChange={(v) => set("ai_support_auto_ticket", v ? "true" : "false")}
                />
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">Cho phép đánh giá phản hồi</p>
                  <p className="text-xs text-muted-foreground">Người dùng có thể 👍/👎 từng câu trả lời của AI</p>
                </div>
                <Switch
                  checked={get("ai_support_enable_rating", "true") === "true"}
                  onCheckedChange={(v) => set("ai_support_enable_rating", v ? "true" : "false")}
                />
              </div>
            </CardContent>
          </Card>

          {/* Rate limiting */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                <CardTitle className="text-sm">Giới hạn & Bảo vệ</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Số tin nhắn tối đa / phút / người dùng</Label>
                <Input
                  type="number"
                  value={get("ai_support_max_messages_per_min", "10")}
                  onChange={(e) => set("ai_support_max_messages_per_min", e.target.value)}
                  min={1}
                  max={60}
                  className="text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Tin nhắn fallback (khi AI lỗi)</Label>
                <Textarea
                  value={get("ai_support_fallback_message", DEFAULT_FALLBACK)}
                  onChange={(e) => set("ai_support_fallback_message", e.target.value)}
                  rows={2}
                  placeholder={DEFAULT_FALLBACK}
                  className="text-sm"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Button onClick={save} disabled={saving} className="w-full" size="lg">
        <Save className="h-4 w-4 mr-2" />
        {saving ? "Đang lưu..." : "Lưu tất cả cấu hình AI"}
      </Button>
    </div>
  );
}

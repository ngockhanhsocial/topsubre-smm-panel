import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Package, Eye, EyeOff, Zap, Hand, Hash, Activity, Settings2,
  DollarSign, Layers, Clock, Shield, RotateCcw, XCircle, Info,
  ChevronDown, ChevronRight, Lightbulb, AlertTriangle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import RichTextEditor from "@/components/RichTextEditor";

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN").format(n) + "₫";

const SERVICE_TYPES = [
  { value: "default", label: "Default", desc: "Dịch vụ tiêu chuẩn (like, follow, view, share…)", icon: "📦", badge: "" },
  { value: "package", label: "Package", desc: "Gói combo gộp nhiều dịch vụ thành một sản phẩm", icon: "📋", badge: "" },
  { value: "subscriptions", label: "Subscriptions", desc: "Tự động duy trì trong nhiều ngày (auto follow/like)", icon: "🔁", badge: "Pro" },
  { value: "custom_comments", label: "Custom Comments", desc: "Bình luận tùy chỉnh – khách nhập từng dòng nội dung", icon: "💬", badge: "" },
  { value: "custom_comments_package", label: "Custom Comments Package", desc: "Gói bình luận tùy chỉnh kèm reaction nâng cao", icon: "📝", badge: "Pro" },
  { value: "comment_likes", label: "Comment Likes", desc: "Like vào một bình luận cụ thể (URL comment)", icon: "👍", badge: "" },
  { value: "comment_replies", label: "Comment Replies", desc: "Trả lời bình luận tự động theo nội dung mẫu", icon: "↩️", badge: "Pro" },
  { value: "mentions", label: "Mentions Custom List", desc: "Tag/mention danh sách username cụ thể", icon: "@", badge: "" },
  { value: "mentions_hashtag", label: "Mentions Hashtag", desc: "Mention người dùng theo hashtag", icon: "#️⃣", badge: "" },
  { value: "mentions_user_followers", label: "Mentions User Followers", desc: "Mention follower của một tài khoản chỉ định", icon: "👥", badge: "Pro" },
  { value: "mentions_media_likers", label: "Mentions Media Likers", desc: "Mention những người đã like một bài viết", icon: "❤️", badge: "Pro" },
  { value: "poll", label: "Poll Votes", desc: "Tăng vote cho khảo sát/poll", icon: "📊", badge: "" },
  { value: "invites_from_groups", label: "Group Invites", desc: "Mời thành viên từ nhóm/cộng đồng cho trước", icon: "📨", badge: "" },
  { value: "drip_feed", label: "Drip Feed Auto", desc: "Tự động chia nhỏ đơn theo lịch trình runs/interval", icon: "💧", badge: "Smart" },
];

const TYPE_GROUPS: Record<string, string[]> = {
  "Phổ biến": ["default", "package", "subscriptions", "drip_feed"],
  "Bình luận": ["custom_comments", "custom_comments_package", "comment_likes", "comment_replies"],
  "Mentions": ["mentions", "mentions_hashtag", "mentions_user_followers", "mentions_media_likers"],
  "Khác": ["poll", "invites_from_groups"],
};


const SERVER_STATUSES = [
  { value: "active", label: "Hoạt động", icon: "🟢", color: "bg-emerald-500/15 text-emerald-600 border-emerald-500/30" },
  { value: "fast", label: "Nhanh", icon: "⚡", color: "bg-blue-500/15 text-blue-600 border-blue-500/30" },
  { value: "slow", label: "Chậm", icon: "🐢", color: "bg-orange-500/15 text-orange-600 border-orange-500/30" },
  { value: "maintenance", label: "Bảo trì", icon: "🔧", color: "bg-yellow-500/15 text-yellow-600 border-yellow-500/30" },
  { value: "stopped", label: "Ngưng nhận đơn", icon: "🔴", color: "bg-red-500/15 text-red-600 border-red-500/30" },
];

export interface ServiceFormData {
  name: string;
  category_id: string;
  price_per_1000: string;
  cost_price: string;
  min_quantity: string;
  max_quantity: string;
  description: string;
  is_active: boolean;
  order_mode: string;
  provider_id: string;
  provider_service_id: string;
  sort_order: number;
  enable_reactions: boolean;
  reaction_mode: "none" | "single" | "multi";
  name_color: string;
  server_status: string;
  server_status_color: string;
  service_type: string;
  allow_dripfeed: boolean;
  allow_refill: boolean;
  allow_cancel: boolean;
  avg_completion_time: string;
  rank_prices: Record<string, number>;
}

export const defaultServiceForm: ServiceFormData = {
  name: "", category_id: "", price_per_1000: "0", cost_price: "0",
  min_quantity: "10", max_quantity: "100000", description: "", is_active: true,
  order_mode: "auto", provider_id: "", provider_service_id: "", sort_order: 0,
  enable_reactions: false, reaction_mode: "none",
  name_color: "", server_status: "active", server_status_color: "",
  service_type: "default", allow_dripfeed: false, allow_refill: false,
  allow_cancel: false, avg_completion_time: "0", rank_prices: {},
};

export function serviceToForm(svc: any): ServiceFormData {
  return {
    name: svc?.name || "",
    category_id: svc?.category_id || "",
    price_per_1000: String(svc?.price_per_1000 || 0),
    cost_price: String(svc?.cost_price || 0),
    min_quantity: String(svc?.min_quantity || 10),
    max_quantity: String(svc?.max_quantity || 100000),
    description: svc?.description || "",
    is_active: svc?.is_active ?? true,
    order_mode: svc?.order_mode || "auto",
    provider_id: svc?.provider_id || "",
    provider_service_id: svc?.provider_service_id || "",
    sort_order: svc?.sort_order || 0,
    enable_reactions: svc?.enable_reactions ?? false,
    reaction_mode: svc?.reaction_mode || (svc?.enable_reactions ? "multi" : "none"),
    name_color: svc?.name_color || "",
    server_status: svc?.server_status || "active",
    server_status_color: svc?.server_status_color || "",
    service_type: svc?.service_type || "default",
    allow_dripfeed: svc?.allow_dripfeed ?? false,
    allow_refill: svc?.allow_refill ?? false,
    allow_cancel: svc?.allow_cancel ?? false,
    avg_completion_time: String(svc?.avg_completion_time || 0),
    rank_prices: (svc?.rank_prices && typeof svc.rank_prices === 'object') ? svc.rank_prices : {},
  };
}

export function formToPayload(form: ServiceFormData) {
  return {
    name: form.name,
    category_id: form.category_id || null,
    price_per_1000: parseFloat(form.price_per_1000),
    cost_price: parseFloat(form.cost_price) || 0,
    min_quantity: parseInt(form.min_quantity),
    max_quantity: parseInt(form.max_quantity),
    description: form.description || null,
    is_active: form.is_active,
    order_mode: form.order_mode,
    provider_id: form.provider_id || null,
    provider_service_id: form.provider_service_id || null,
    sort_order: form.sort_order,
    enable_reactions: form.reaction_mode !== "none",
    reaction_mode: form.reaction_mode,
    name_color: form.name_color || null,
    server_status: form.server_status || "active",
    server_status_color: form.server_status_color || null,
    service_type: form.service_type || "default",
    allow_dripfeed: form.allow_dripfeed,
    allow_refill: form.allow_refill,
    allow_cancel: form.allow_cancel,
    avg_completion_time: parseInt(form.avg_completion_time) || 0,
    rank_prices: form.rank_prices || {},
  };
}

interface ServiceFormProps {
  form: ServiceFormData;
  onChange: (form: ServiceFormData) => void;
  categories: any[];
  providers: any[];
  platforms: any[];
  ranks: any[];
  isEdit: boolean;
}

function SectionHeader({ icon: Icon, title, color = "text-primary" }: { icon: any; title: string; color?: string }) {
  return (
    <div className="flex items-center gap-2 pb-1">
      <div className="w-1 h-5 rounded-full bg-primary" />
      <Icon className={cn("h-4 w-4", color)} />
      <h3 className="text-sm font-bold uppercase tracking-wide">{title}</h3>
    </div>
  );
}

export default function ServiceForm({ form, onChange, categories, providers, platforms, ranks, isEdit }: ServiceFormProps) {
  const [advancedOpen, setAdvancedOpen] = useState(true);
  const [pricingOpen, setPricingOpen] = useState(true);

  // ✅ Guard chống crash nếu props undefined (phòng trường hợp parent truyền sai)
  const safeCategories = Array.isArray(categories) ? categories : [];
  const safeProviders = Array.isArray(providers) ? providers : [];
  const safePlatforms = Array.isArray(platforms) ? platforms : [];
  const safeRanks = Array.isArray(ranks) ? ranks : [];

  const update = (patch: Partial<ServiceFormData>) => onChange({ ...form, ...patch });

  const costPrice = parseFloat(form.cost_price) || 0;
  const retailPrice = parseFloat(form.price_per_1000) || 0;
  const profitMargin = retailPrice > 0 ? ((retailPrice - costPrice) / retailPrice * 100) : 0;
  const profitAmount = retailPrice - costPrice;

  const previewCategory = safeCategories.find(c => c.id === form.category_id);
  const previewPlatform = previewCategory ? safePlatforms.find((p: any) => p.id === previewCategory.platform_id) : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-6">
      {/* ===== MAIN CONTENT (Left 2/3) ===== */}
      <div className="lg:col-span-2 space-y-5">
        {/* Service Name */}
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5 text-sm font-semibold">
                🏷️ Tên dịch vụ <span className="text-destructive">*</span>
              </Label>
              <Input
                value={form.name}
                onChange={(e) => update({ name: e.target.value })}
                placeholder="Nhập tên dịch vụ"
                className="h-10"
              />
            </div>

            {/* Category + Service Type */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5 text-sm font-semibold">
                  📁 Chuyên mục <span className="text-destructive">*</span>
                </Label>
                <Select value={form.category_id} onValueChange={(v) => update({ category_id: v })}>
                  <SelectTrigger className="h-10"><SelectValue placeholder="-- Chọn chuyên mục --" /></SelectTrigger>
                  <SelectContent>
                    {safeCategories.map(c => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.platforms?.icon || "🌐"} {c.platforms?.name ? `${c.platforms.name} > ` : ""}{c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5 text-sm font-semibold">
                  ⚙️ Loại dịch vụ <span className="text-destructive">*</span>
                </Label>
                <Select value={form.service_type} onValueChange={(v) => update({ service_type: v })}>
                  <SelectTrigger className="h-10">
                    <SelectValue>
                      {(() => {
                        const t = SERVICE_TYPES.find(x => x.value === form.service_type);
                        return t ? (
                          <span className="flex items-center gap-1.5">
                            <span>{t.icon}</span>
                            <span className="truncate">{t.label}</span>
                            {t.badge && <Badge variant="outline" className="text-[8px] h-3.5 px-1">{t.badge}</Badge>}
                          </span>
                        ) : "-- Chọn loại --";
                      })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent className="max-h-[420px]">
                    {Object.entries(TYPE_GROUPS).map(([group, values]) => (
                      <div key={group}>
                        <div className="px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground bg-muted/40 sticky top-0">{group}</div>
                        {values.map(v => {
                          const t = SERVICE_TYPES.find(x => x.value === v);
                          if (!t) return null;
                          return (
                            <SelectItem key={t.value} value={t.value} className="py-2">
                              <div className="flex items-start gap-2 pr-2">
                                <span className="text-base leading-none mt-0.5">{t.icon}</span>
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-semibold">{t.label}</span>
                                    {t.badge && <Badge variant="outline" className="text-[8px] h-3.5 px-1">{t.badge}</Badge>}
                                  </div>
                                  <p className="text-[10px] text-muted-foreground line-clamp-1">{t.desc}</p>
                                </div>
                              </div>
                            </SelectItem>
                          );
                        })}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
                {form.service_type && (
                  <div className="flex items-start gap-2 p-2.5 rounded-lg bg-primary/5 border border-primary/10">
                    <Info className="h-3.5 w-3.5 text-primary mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-primary flex items-center gap-1.5">
                        <span>{SERVICE_TYPES.find(t => t.value === form.service_type)?.icon}</span>
                        {SERVICE_TYPES.find(t => t.value === form.service_type)?.label}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {SERVICE_TYPES.find(t => t.value === form.service_type)?.desc}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Description */}
        <Card>
          <CardContent className="p-4 space-y-2">
            <Label className="flex items-center gap-1.5 text-sm font-semibold">📝 Mô tả</Label>
            <RichTextEditor
              value={form.description}
              onChange={(val) => update({ description: val })}
            />
          </CardContent>
        </Card>

        {/* ===== PRICING SECTION ===== */}
        <Card>
          <CardContent className="p-4 space-y-4">
            <button
              type="button"
              className="w-full flex items-center justify-between"
              onClick={() => setPricingOpen(!pricingOpen)}
            >
              <SectionHeader icon={DollarSign} title="THÔNG TIN GIÁ CẢ" color="text-amber-500" />
              {pricingOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>

            {pricingOpen && (
              <div className="space-y-4 pt-2">
                {/* Cost + Retail */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-red-500">
                      💰 Giá vốn <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <Input
                        type="number"
                        value={form.cost_price}
                        onChange={(e) => update({ cost_price: e.target.value })}
                        placeholder="0.0000"
                        className="h-10 pr-14"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">VND</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="flex items-center gap-1.5 text-sm font-semibold text-green-600">
                      🏪 Giá bán lẻ <span className="text-destructive">*</span>
                    </Label>
                    <div className="relative">
                      <Input
                        type="number"
                        value={form.price_per_1000}
                        onChange={(e) => update({ price_per_1000: e.target.value })}
                        placeholder="0.0000"
                        className="h-10 pr-14"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground">VND</span>
                    </div>
                  </div>
                </div>

                {/* Profit indicator */}
                {(costPrice > 0 || retailPrice > 0) && (
                  <div className={cn(
                    "p-3 rounded-lg border flex items-center justify-between",
                    profitAmount > 0
                      ? "bg-emerald-500/5 border-emerald-500/20"
                      : profitAmount < 0
                        ? "bg-red-500/5 border-red-500/20"
                        : "bg-muted/50"
                  )}>
                    <div className="flex items-center gap-2">
                      {profitAmount < 0 && <AlertTriangle className="h-4 w-4 text-destructive" />}
                      <span className="text-xs font-medium">
                        {profitAmount > 0 ? "📈 Lợi nhuận:" : profitAmount < 0 ? "⚠️ Lỗ:" : "Hòa vốn"}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className={cn(
                        "text-sm font-bold",
                        profitAmount > 0 ? "text-emerald-600" : profitAmount < 0 ? "text-destructive" : ""
                      )}>
                        {profitAmount >= 0 ? "+" : ""}{formatVND(profitAmount)}/1000
                      </span>
                      <span className="text-[10px] text-muted-foreground ml-2">
                        ({profitMargin.toFixed(1)}%)
                      </span>
                    </div>
                  </div>
                )}

                {/* Rank Prices */}
                {safeRanks.length > 0 && (
                  <div className="space-y-3">
                    <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Giá theo cấp bậc (để trống = tính tự động từ giảm giá %)
                    </Label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {safeRanks.map((rank: any) => {
                        const autoPrice = retailPrice * (1 - (rank.discount_percent || 0) / 100);
                        const customPrice = form.rank_prices[rank.id];
                        return (
                          <div key={rank.id} className="space-y-1.5">
                            <Label className="text-xs flex items-center gap-1.5">
                              <span className="inline-flex items-center justify-center w-5 h-5 rounded text-[9px] font-bold" 
                                style={{ backgroundColor: (rank.color || '#6366f1') + '20', color: rank.color || '#6366f1' }}>
                                {rank.icon || rank.name?.charAt(0)}
                              </span>
                              {rank.name}
                              <span className="text-muted-foreground">(-{rank.discount_percent}%)</span>
                            </Label>
                            <div className="relative">
                              <Input
                                type="number"
                                value={customPrice !== undefined ? customPrice : ""}
                                onChange={(e) => {
                                  const newPrices = { ...form.rank_prices };
                                  if (e.target.value === "") {
                                    delete newPrices[rank.id];
                                  } else {
                                    newPrices[rank.id] = parseFloat(e.target.value) || 0;
                                  }
                                  update({ rank_prices: newPrices });
                                }}
                                placeholder={formatVND(Math.round(autoPrice))}
                                className="h-9 pr-14 text-xs"
                              />
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted-foreground">VND</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* ===== QUANTITY ===== */}
        <Card>
          <CardContent className="p-4 space-y-4">
            <SectionHeader icon={Layers} title="CÀI ĐẶT SỐ LƯỢNG" color="text-violet-500" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5 text-sm font-semibold">
                  ↓ Số lượng tối thiểu <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-primary">MIN</span>
                  <Input
                    type="number"
                    value={form.min_quantity}
                    onChange={(e) => update({ min_quantity: e.target.value })}
                    className="h-10 pl-14"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5 text-sm font-semibold">
                  ↑ Số lượng tối đa <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-500">MAX</span>
                  <Input
                    type="number"
                    value={form.max_quantity}
                    onChange={(e) => update({ max_quantity: e.target.value })}
                    className="h-10 pl-14"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Reaction Mode */}
        <Card>
          <CardContent className="p-4 space-y-4">
            <SectionHeader icon={Activity} title="CẢM XÚC NÂNG CAO" color="text-pink-500" />
            <div className="grid grid-cols-3 gap-3">
              {[
                { value: "none", label: "Tắt", icon: "🚫", desc: "Không có cảm xúc" },
                { value: "single", label: "1 cảm xúc", icon: "👍", desc: "Tự động theo API" },
                { value: "multi", label: "Đa cảm xúc", icon: "❤️😮😆", desc: "User chọn nhiều loại" },
              ].map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => update({ reaction_mode: opt.value as any, enable_reactions: opt.value !== "none" })}
                  className={cn(
                    "flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all text-center",
                    form.reaction_mode === opt.value
                      ? "border-primary bg-primary/10 shadow-sm"
                      : "border-border hover:border-primary/40 bg-background"
                  )}
                >
                  <span className="text-xl">{opt.icon}</span>
                  <span className="text-xs font-semibold">{opt.label}</span>
                  <span className="text-[9px] text-muted-foreground leading-tight">{opt.desc}</span>
                </button>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ===== SIDEBAR (Right 1/3) ===== */}
      <div className="space-y-4">
        {/* Status Card */}
        <Card className="border-primary/20">
          <CardContent className="p-4 space-y-4">
            <SectionHeader icon={Eye} title="TRẠNG THÁI" color="text-blue-500" />
            <div className="space-y-3">
              <div className="space-y-2">
                <Label className="text-sm font-semibold flex items-center gap-1.5">
                  👁️ Hiển Thị <span className="text-destructive">*</span>
                </Label>
                <Select
                  value={form.is_active ? "visible" : "hidden"}
                  onValueChange={(v) => update({ is_active: v === "visible" })}
                >
                  <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="visible">Hiển Thị</SelectItem>
                    <SelectItem value="hidden">Ẩn</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Trạng thái Server</Label>
                <Select value={form.server_status} onValueChange={(v) => update({ server_status: v })}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {SERVER_STATUSES.map(s => (
                      <SelectItem key={s.value} value={s.value}>{s.icon} {s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Chế độ xử lý</Label>
                <Select value={form.order_mode} onValueChange={(v) => update({ order_mode: v })}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">⚡ Tự động (API)</SelectItem>
                    <SelectItem value="manual">✋ Duyệt tay</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* API Config */}
        <Card className="border-amber-500/20">
          <CardContent className="p-4 space-y-4">
            <SectionHeader icon={Hash} title="CẤU HÌNH API" color="text-amber-500" />
            <div className="space-y-3">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">📡 Nhà cung cấp API</Label>
                <Select value={form.provider_id || "system"} onValueChange={(v) => update({ provider_id: v === "system" ? "" : v })}>
                  <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="system">Hệ thống</SelectItem>
                    {safeProviders.map((p: any) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>

              {!form.provider_id ? (
                <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20">
                  <p className="text-xs font-medium text-amber-600">
                    Các đơn hàng của dịch vụ này sẽ cần được bạn xử lý thủ công.
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Nếu bạn cần tài liệu API để kết nối vào Tool thì có thể xem tại đây.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1">
                    <Hash className="h-3 w-3" /> ID dịch vụ NCC
                  </Label>
                  <Input
                    value={form.provider_service_id}
                    onChange={(e) => update({ provider_service_id: e.target.value })}
                    placeholder="VD: 1234"
                    className="h-9 text-xs"
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Advanced Options */}
        <Card>
          <CardContent className="p-4 space-y-4">
            <button
              type="button"
              className="w-full flex items-center justify-between"
              onClick={() => setAdvancedOpen(!advancedOpen)}
            >
              <SectionHeader icon={Settings2} title="TÙY CHỌN NÂNG CAO" color="text-cyan-500" />
              {advancedOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>

            {advancedOpen && (
              <div className="space-y-3 pt-1">
                {/* Dripfeed */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">🔄</span>
                    <div>
                      <p className="text-xs font-semibold">Dripfeed</p>
                      <p className="text-[10px] text-muted-foreground">Chia nhỏ đơn hàng theo thời gian</p>
                    </div>
                  </div>
                  <Switch
                    checked={form.allow_dripfeed}
                    onCheckedChange={(v) => update({ allow_dripfeed: v })}
                  />
                </div>

                {/* Refill */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">💎</span>
                    <div>
                      <p className="text-xs font-semibold">Bảo hành (Refill)</p>
                      <p className="text-[10px] text-muted-foreground">Hỗ trợ bảo hành khi có sự cố</p>
                    </div>
                  </div>
                  <Switch
                    checked={form.allow_refill}
                    onCheckedChange={(v) => update({ allow_refill: v })}
                  />
                </div>

                {/* Allow Cancel */}
                <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                  <div className="flex items-center gap-2.5">
                    <span className="text-lg">❌</span>
                    <div>
                      <p className="text-xs font-semibold">Cho phép hủy</p>
                      <p className="text-[10px] text-muted-foreground">Khách hàng có thể hủy đơn hàng</p>
                    </div>
                  </div>
                  <Switch
                    checked={form.allow_cancel}
                    onCheckedChange={(v) => update({ allow_cancel: v })}
                  />
                </div>

                {/* Avg Completion Time */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Thời gian hoàn thành TB
                    <span className="text-[10px] text-muted-foreground font-normal">(nếu có)</span>
                  </Label>
                  <div className="relative">
                    <Input
                      type="number"
                      value={form.avg_completion_time}
                      onChange={(e) => update({ avg_completion_time: e.target.value })}
                      placeholder="0"
                      className="h-9 text-xs pr-12"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-semibold text-muted-foreground">Giây</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">Thời gian hoàn thành trung bình của số lượng 1.000</p>
                </div>

                {/* Sort Order */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Thứ tự sắp xếp</Label>
                  <Input
                    type="number"
                    value={form.sort_order}
                    onChange={(e) => update({ sort_order: parseInt(e.target.value) || 0 })}
                    className="h-9 text-xs"
                  />
                </div>

                {/* Name Color */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Màu tên dịch vụ</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.name_color || "#ffffff"}
                      onChange={(e) => update({ name_color: e.target.value })}
                      className="w-8 h-8 rounded border border-input cursor-pointer shrink-0"
                    />
                    <Input
                      value={form.name_color}
                      onChange={(e) => update({ name_color: e.target.value })}
                      placeholder="VD: #FF0000"
                      className="h-8 text-xs flex-1"
                    />
                    {form.name_color && (
                      <Button variant="ghost" size="sm" className="h-8 text-xs px-2" onClick={() => update({ name_color: "" })}>✕</Button>
                    )}
                  </div>
                  {form.name_color && (
                    <p className="text-xs">Xem trước: <span style={{ color: form.name_color }} className="font-semibold">{form.name || "Tên dịch vụ"}</span></p>
                  )}
                </div>

                {/* Server Status Color */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold">Màu trạng thái tùy chỉnh</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form.server_status_color || "#22c55e"}
                      onChange={(e) => update({ server_status_color: e.target.value })}
                      className="w-8 h-8 rounded border border-input cursor-pointer shrink-0"
                    />
                    <Input
                      value={form.server_status_color}
                      onChange={(e) => update({ server_status_color: e.target.value })}
                      placeholder="Mặc định"
                      className="h-8 text-xs flex-1"
                    />
                    {form.server_status_color && (
                      <Button variant="ghost" size="sm" className="h-8 text-xs px-2" onClick={() => update({ server_status_color: "" })}>✕</Button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Guidelines */}
        <Card className="border-blue-500/20 bg-blue-500/5">
          <CardContent className="p-4 space-y-3">
            <SectionHeader icon={Lightbulb} title="HƯỚNG DẪN" color="text-blue-500" />
            <div className="space-y-2">
              <p className="text-xs font-medium text-blue-600">💡 Lưu ý quan trọng</p>
              <ul className="space-y-1">
                {[
                  "Điền đầy đủ thông tin bắt buộc có dấu (*)",
                  "Giá bán phải lớn hơn giá vốn",
                  "Số lượng tối đa phải lớn hơn số lượng tối thiểu",
                  "Cấu hình API chỉ cần thiết khi dùng API ngoài",
                  "Bảo hành (Refill) cần NCC hỗ trợ tính năng này",
                ].map((tip, i) => (
                  <li key={i} className="text-[11px] text-muted-foreground flex items-start gap-1.5">
                    <span className="text-blue-500 mt-0.5">•</span>
                    {tip}
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

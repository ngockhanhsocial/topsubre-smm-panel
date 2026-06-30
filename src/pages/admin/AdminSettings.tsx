import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import PricingConfigTab from "@/components/admin/PricingConfigTab";
import MenuConfigTab from "@/components/admin/MenuConfigTab";
import TelegramTemplateCard from "@/components/admin/TelegramTemplateCard";
import CronJobsTab from "@/components/admin/CronJobsTab";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import RichTextEditor from "@/components/RichTextEditor";
import { useToast } from "@/hooks/use-toast";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Plus, Edit, Trash2, Save, Building2, CreditCard, RefreshCw, Plug, Download,
  CheckCircle, Send, Zap, ChevronDown, ChevronUp, ExternalLink, Copy,
  AlertTriangle, Settings, Globe, Palette, Bot, Bell, Shield, Wallet,
  Smartphone, Eye, EyeOff, Key, Radio, MessageSquare, Clock, MapPin,
  Server, Database, MonitorSmartphone, Megaphone, LayoutGrid, FileText, Crown,
  BarChart3, ArrowUp, ArrowDown, TrendingUp, TrendingDown, Minus, User
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

const invokeAdminFunction = async (functionName: string, body: Record<string, unknown> = {}) => {
  const { data, error } = await supabase.functions.invoke(functionName, { body });
  if (error) throw error;
  return data as any;
};

type SettingsTab = "banks" | "autobank" | "providers" | "deposit_ui" | "account_sections" | "appearance" | "telegram" | "tg_templates" | "general" | "homepage" | "seo" | "contact_info" | "smm_panel" | "pricing_config" | "menu_config" | "connections" | "cron_jobs";

const settingsNavItems: { id: SettingsTab; label: string; icon: any; description: string; group: string }[] = [
  { id: "general", label: "Cài đặt chung", icon: Settings, description: "Tên, tiền tệ, thông báo", group: "Hệ thống" },
  { id: "smm_panel", label: "Cài đặt SMM Panel", icon: LayoutGrid, description: "VAT, chế độ đơn hàng, dữ liệu", group: "Hệ thống" },
  { id: "pricing_config", label: "Cấu hình bảng giá", icon: Crown, description: "Markup cấp bậc, đồng bộ giá", group: "Dịch vụ" },
  { id: "homepage", label: "Trang chủ", icon: Globe, description: "Hero, CTA, nội dung", group: "Hệ thống" },
  { id: "seo", label: "SEO & Analytics", icon: FileText, description: "Meta tags, Google Analytics, GTM", group: "Hệ thống" },
  { id: "contact_info", label: "Liên hệ & Hỗ trợ", icon: Smartphone, description: "Zalo, Facebook, SĐT, Telegram", group: "Hệ thống" },
  { id: "connections", label: "Kết nối", icon: Plug, description: "SMTP & Telegram Bot", group: "Hệ thống" },
  { id: "banks", label: "Ngân hàng", icon: Building2, description: "Tài khoản & cú pháp", group: "Thanh toán" },
  { id: "autobank", label: "Autobank SePay", icon: Zap, description: "Cấu hình tự động", group: "Thanh toán" },
  { id: "providers", label: "Nhà cung cấp API", icon: Server, description: "SMM providers", group: "Dịch vụ" },
  { id: "appearance", label: "Cấu hình giao diện", icon: Palette, description: "Logo, favicon, nền, theme", group: "Giao diện" },
  { id: "deposit_ui", label: "Giao diện nạp tiền", icon: Wallet, description: "Ghi chú & icon menu", group: "Giao diện" },
  { id: "account_sections", label: "Trang tài khoản", icon: MonitorSmartphone, description: "Bật/tắt mục hiển thị", group: "Giao diện" },
  { id: "menu_config", label: "Cấu hình Menu", icon: LayoutGrid, description: "Ẩn/hiện, sắp xếp menu sidebar", group: "Giao diện" },
  { id: "telegram", label: "Telegram Bot", icon: Bot, description: "Kết nối & thông báo", group: "Telegram" },
  { id: "tg_templates", label: "Template tin nhắn", icon: MessageSquare, description: "Tùy chỉnh nội dung", group: "Telegram" },
  { id: "cron_jobs", label: "Cron Jobs", icon: Clock, description: "Lịch tự động hệ thống", group: "Hệ thống" },
];

export default function AdminSettings() {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<SettingsTab>(() => {
    const tab = searchParams.get("tab");
    if (tab && settingsNavItems.some(i => i.id === tab)) return tab as SettingsTab;
    return "general";
  });
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // API Providers
  const [providers, setProviders] = useState<any[]>([]);
  const [providerDialog, setProviderDialog] = useState(false);
  const [editProvider, setEditProvider] = useState<any | null>(null);
  const [provForm, setProvForm] = useState({
    name: "", api_url: "", api_key: "", is_active: true, markup_percent: "0",
    api_type: "smmpanel2", auto_sync_services: true, auto_sync_prices: true,
    auto_sync_names: false, filter_html: true, currency_rate: "1", pricing_mode: "per_1000",
    markup_retail: "0", markup_collaborator: "0", markup_agent: "0", markup_distributor: "0",
    order_sync_limit: "100",
  });

  // Provider balance
  const [providerBalances, setProviderBalances] = useState<Record<string, { balance: string; currency: string; services_count: number; loading: boolean; error?: string }>>({});

  // Auto-detect provider API
  const [detectLoading, setDetectLoading] = useState(false);
  const [detectResult, setDetectResult] = useState<null | { ok: boolean; api_type?: string; balance?: any; currency?: string; service_count?: number; error?: string }>(null);

  const handleDetectProvider = async () => {
    if (!provForm.api_url || !provForm.api_key) {
      toast({ title: "Cần nhập URL và API Key trước", variant: "destructive" });
      return;
    }
    setDetectLoading(true);
    setDetectResult(null);
    const { data, error } = await supabase.functions.invoke("provider-detect", {
      body: { api_url: provForm.api_url, api_key: provForm.api_key },
    });
    setDetectLoading(false);
    if (error) {
      setDetectResult({ ok: false, error: error.message });
      toast({ title: "Nhận diện thất bại", description: error.message, variant: "destructive" });
      return;
    }
    setDetectResult(data);
    if (data?.ok) {
      toast({
        title: "✓ Đã nhận diện chuẩn API v2",
        description: `Số dư: ${data.balance ?? "?"} ${data.currency ?? ""} · ${data.service_count ?? 0} dịch vụ`,
      });
    } else {
      toast({ title: "Không nhận diện được API", description: data?.error || "", variant: "destructive" });
    }
  };

  // Price compare dialog
  const [priceCompareDialog, setPriceCompareDialog] = useState(false);
  const [priceCompareProvider, setPriceCompareProvider] = useState<any>(null);
  const [priceCompareData, setPriceCompareData] = useState<any>(null);
  const [priceCompareLoading, setPriceCompareLoading] = useState(false);
  const [priceCompareMarkup, setPriceCompareMarkup] = useState("");
  const [priceCompareFilter, setPriceCompareFilter] = useState<"all" | "changed" | "increased" | "decreased">("changed");
  const [priceSyncing, setPriceSyncing] = useState(false);

  // Bank Accounts
  const [banks, setBanks] = useState<any[]>([]);
  const [bankDialog, setBankDialog] = useState(false);
  const [editBank, setEditBank] = useState<any | null>(null);
  const [bankForm, setBankForm] = useState({ bank_code: "", bank_name: "", account_number: "", account_name: "", is_active: true, sort_order: 0 });
  const [vietqrBanks, setVietqrBanks] = useState<any[]>([]);
  const [vietqrLoading, setVietqrLoading] = useState(false);

  // Site Settings
  const [settings, setSettings] = useState<Record<string, string>>({});

  // Provider sync
  const [syncing, setSyncing] = useState(false);
  const [syncResult, setSyncResult] = useState<any>(null);

  // Collapsible states
  const [sepayOpen, setSepayOpen] = useState(false);
  const [showApiKey, setShowApiKey] = useState<Record<string, boolean>>({});

  useEffect(() => {
    fetchProviders();
    fetchBanks();
    fetchSettings();
  }, []);

  const fetchProviders = async () => {
    const { data } = await supabase.from("api_providers").select("*").order("created_at");
    setProviders(data || []);
  };

  const fetchBanks = async () => {
    const { data } = await supabase.from("bank_accounts").select("*").order("sort_order");
    setBanks(data || []);
  };

  const fetchVietqrBanks = async () => {
    if (vietqrBanks.length > 0) return;
    setVietqrLoading(true);
    try {
      const res = await fetch("https://api.vietqr.io/v2/banks");
      const json = await res.json();
      if (json.data) setVietqrBanks(json.data);
    } catch (e) { console.error("Failed to fetch VietQR banks", e); }
    setVietqrLoading(false);
  };

  const fetchSettings = async () => {
    const { data } = await supabase.from("site_settings").select("*");
    const map: Record<string, string> = {};
    (data || []).forEach((s: any) => { map[s.key] = s.value; });
    setSettings(map);
  };

  // Provider CRUD
  const openProviderDialog = (p?: any) => {
    setEditProvider(p || null);
    setProvForm({
      name: p?.name || "", api_url: p?.api_url || "", api_key: p?.api_key || "",
      is_active: p?.is_active ?? true, markup_percent: String(p?.markup_percent || 0),
      api_type: p?.api_type || "smmpanel2",
      auto_sync_services: p?.auto_sync_services ?? true,
      auto_sync_prices: p?.auto_sync_prices ?? true,
      auto_sync_names: p?.auto_sync_names ?? false,
      filter_html: p?.filter_html ?? true,
      currency_rate: String(p?.currency_rate || 1),
      pricing_mode: p?.pricing_mode || "per_1000",
      markup_retail: String(p?.markup_retail || 0),
      markup_collaborator: String(p?.markup_collaborator || 0),
      markup_agent: String(p?.markup_agent || 0),
      markup_distributor: String(p?.markup_distributor || 0),
      order_sync_limit: String(p?.order_sync_limit || 100),
    });
    setProviderDialog(true);
  };

  const saveProvider = async () => {
    const payload = {
      name: provForm.name, api_url: provForm.api_url, api_key: provForm.api_key,
      is_active: provForm.is_active, api_type: provForm.api_type,
      markup_percent: parseFloat(provForm.markup_percent) || 0,
      auto_sync_services: provForm.auto_sync_services,
      auto_sync_prices: provForm.auto_sync_prices,
      auto_sync_names: provForm.auto_sync_names,
      filter_html: provForm.filter_html,
      currency_rate: parseFloat(provForm.currency_rate) || 1,
      pricing_mode: provForm.pricing_mode,
      markup_retail: parseFloat(provForm.markup_retail) || 0,
      markup_collaborator: parseFloat(provForm.markup_collaborator) || 0,
      markup_agent: parseFloat(provForm.markup_agent) || 0,
      markup_distributor: parseFloat(provForm.markup_distributor) || 0,
      order_sync_limit: parseInt(provForm.order_sync_limit) || 100,
    };
    const { error } = editProvider
      ? await supabase.from("api_providers").update(payload).eq("id", editProvider.id)
      : await supabase.from("api_providers").insert(payload);
    if (error) { toast({ title: "Lỗi", description: error.message, variant: "destructive" }); return; }
    toast({ title: editProvider ? "Đã cập nhật" : "Đã thêm nhà cung cấp" });
    setProviderDialog(false);
    fetchProviders();
  };

  const deleteProvider = async (id: string) => {
    const { error } = await supabase.from("api_providers").delete().eq("id", id);
    if (error) { toast({ title: "Lỗi", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Đã xóa" });
    fetchProviders();
  };

  const invokeProviderSync = async (body: Record<string, unknown>) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(
      `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/provider-sync`,
      { method: "POST", headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` }, body: JSON.stringify(body) }
    );
    return res.json();
  };

  const testProvider = async (id: string) => {
    setSyncing(true);
    try {
      const result = await invokeProviderSync({ action: "test_connection", provider_id: id });
      if (result.success) toast({ title: "Kết nối thành công!", description: `Số dư: ${result.balance} ${result.currency || ""}` });
      else toast({ title: "Lỗi kết nối", description: result.error, variant: "destructive" });
    } catch { toast({ title: "Lỗi", description: "Không thể kết nối", variant: "destructive" }); }
    setSyncing(false);
  };

  const syncProvider = async (id: string, name: string) => {
    setSyncing(true);
    setSyncResult(null);
    toast({ title: "Đang đồng bộ...", description: `Đang import dịch vụ từ ${name}` });
    try {
      const result = await invokeProviderSync({ action: "sync_services", provider_id: id });
      if (result.success) { setSyncResult(result); toast({ title: "Đồng bộ thành công!", description: `${result.imported} mới, ${result.updated} cập nhật` }); }
      else toast({ title: "Lỗi đồng bộ", description: result.error, variant: "destructive" });
    } catch { toast({ title: "Lỗi", variant: "destructive" }); }
    setSyncing(false);
  };

  const batchCheckStatus = async () => {
    setSyncing(true);
    try {
      const result = await invokeProviderSync({ action: "check_status" });
      toast({ title: "Đã cập nhật", description: `${result.checked || 0} đơn hàng được cập nhật trạng thái` });
    } catch { toast({ title: "Lỗi", variant: "destructive" }); }
    setSyncing(false);
  };

  // Check single provider balance
  const checkProviderBalance = async (id: string) => {
    setProviderBalances(prev => ({ ...prev, [id]: { balance: "", currency: "", services_count: 0, loading: true } }));
    try {
      const result = await invokeProviderSync({ action: "test_connection", provider_id: id });
      if (result.success) {
        setProviderBalances(prev => ({ ...prev, [id]: { balance: result.balance, currency: result.currency || "", services_count: result.services_count || 0, loading: false } }));
      } else {
        setProviderBalances(prev => ({ ...prev, [id]: { balance: "", currency: "", services_count: 0, loading: false, error: result.error } }));
      }
    } catch {
      setProviderBalances(prev => ({ ...prev, [id]: { balance: "", currency: "", services_count: 0, loading: false, error: "Lỗi kết nối" } }));
    }
  };

  // Check all provider balances
  const checkAllBalances = async () => {
    for (const p of providers) {
      checkProviderBalance(p.id);
    }
  };

  // Open price compare dialog
  const openPriceCompare = async (provider: any) => {
    setPriceCompareProvider(provider);
    setPriceCompareMarkup(String(provider.markup_percent || 0));
    setPriceCompareData(null);
    setPriceCompareDialog(true);
    setPriceCompareLoading(true);
    try {
      const result = await invokeProviderSync({ action: "compare_prices", provider_id: provider.id });
      setPriceCompareData(result);
    } catch {
      toast({ title: "Lỗi", description: "Không thể lấy dữ liệu giá", variant: "destructive" });
    }
    setPriceCompareLoading(false);
  };

  // Re-compare with custom markup
  const recompareWithMarkup = async () => {
    if (!priceCompareProvider) return;
    setPriceCompareLoading(true);
    try {
      const result = await invokeProviderSync({ action: "compare_prices", provider_id: priceCompareProvider.id, markup_percent: parseFloat(priceCompareMarkup) || 0 });
      setPriceCompareData(result);
    } catch {
      toast({ title: "Lỗi", variant: "destructive" });
    }
    setPriceCompareLoading(false);
  };

  // Apply price sync
  const applyPriceSync = async () => {
    if (!priceCompareProvider) return;
    setPriceSyncing(true);
    try {
      const result = await invokeProviderSync({ action: "sync_prices", provider_id: priceCompareProvider.id });
      if (result.success) {
        toast({ title: "✅ Đồng bộ giá thành công!", description: `${result.updated} dịch vụ được cập nhật` });
        setPriceCompareDialog(false);
      } else {
        toast({ title: "Lỗi", description: result.error, variant: "destructive" });
      }
    } catch {
      toast({ title: "Lỗi", variant: "destructive" });
    }
    setPriceSyncing(false);
  };

  const openBankDialog = (b?: any) => {
    setEditBank(b || null);
    setBankForm({
      bank_code: b?.bank_code || "", bank_name: b?.bank_name || "",
      account_number: b?.account_number || "", account_name: b?.account_name || "",
      is_active: b?.is_active ?? true, sort_order: b?.sort_order || 0,
    });
    setBankDialog(true);
    fetchVietqrBanks();
  };

  const saveBank = async () => {
    const { error } = editBank
      ? await supabase.from("bank_accounts").update(bankForm).eq("id", editBank.id)
      : await supabase.from("bank_accounts").insert(bankForm);
    if (error) { toast({ title: "Lỗi", description: error.message, variant: "destructive" }); return; }
    toast({ title: editBank ? "Đã cập nhật" : "Đã thêm tài khoản" });
    setBankDialog(false);
    fetchBanks();
  };

  const deleteBank = async (id: string) => {
    const { error } = await supabase.from("bank_accounts").delete().eq("id", id);
    if (error) { toast({ title: "Lỗi", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Đã xóa" });
    fetchBanks();
  };

  // Settings save
  const saveSetting = async (key: string, value: string) => {
    const { error } = await supabase.from("site_settings").upsert({ key, value }, { onConflict: "key" });
    if (error) { toast({ title: "Lỗi", description: error.message, variant: "destructive" }); return; }
    setSettings((prev) => ({ ...prev, [key]: value }));
    toast({ title: "Đã lưu" });
  };

  const saveMultipleSettings = async (keys: string[]) => {
    for (const k of keys) {
      if (settings[k] !== undefined) {
        await supabase.from("site_settings").upsert({ key: k, value: settings[k] }, { onConflict: "key" });
      }
    }
    toast({ title: "✅ Đã lưu tất cả cài đặt!" });
  };

  const webhookUrl = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/sepay-webhook`;
  const telegramWebhookUrl = `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/telegram-bot`;
  const sepayEnabled = settings.sepay_autobank_enabled !== "false";

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "📋 Đã sao chép!" });
  };

  const invokeTelegramBot = async (body: Record<string, unknown>) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(telegramWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` },
      body: JSON.stringify(body),
    });
    return res.json();
  };

  // Get current tab info
  const currentTab = settingsNavItems.find(i => i.id === activeTab)!;

  // Group nav items
  const groups = settingsNavItems.reduce((acc, item) => {
    if (!acc[item.group]) acc[item.group] = [];
    acc[item.group].push(item);
    return acc;
  }, {} as Record<string, typeof settingsNavItems>);

  return (
    <AdminLayout>
      <div className="space-y-4">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center">
                <Settings className="h-5 w-5 text-primary" />
              </div>
              Cài đặt hệ thống
            </h1>
            <p className="text-sm text-muted-foreground mt-1">Quản lý cấu hình toàn bộ hệ thống SMM Panel</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="gap-1.5 py-1">
              <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              Hệ thống hoạt động
            </Badge>
          </div>
        </div>

        {/* Mobile tab selector */}
        <div className="lg:hidden">
          <Button
            variant="outline"
            className="w-full justify-between"
            onClick={() => setMobileNavOpen(!mobileNavOpen)}
          >
            <span className="flex items-center gap-2">
              <currentTab.icon className="h-4 w-4" />
              {currentTab.label}
            </span>
            <ChevronDown className={cn("h-4 w-4 transition-transform", mobileNavOpen && "rotate-180")} />
          </Button>
          {mobileNavOpen && (
            <Card className="mt-2 p-2">
              {Object.entries(groups).map(([group, items]) => (
                <div key={group}>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-3 py-2">{group}</p>
                  {items.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => { setActiveTab(item.id); setMobileNavOpen(false); }}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors",
                        activeTab === item.id ? "bg-primary/10 text-primary font-medium" : "text-muted-foreground hover:bg-muted"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </button>
                  ))}
                </div>
              ))}
            </Card>
          )}
        </div>

        {/* Main Layout: Sidebar + Content */}
        <div className="flex gap-6">
          {/* Desktop Sidebar Nav */}
          <aside className="hidden lg:block w-64 shrink-0">
            <Card className="sticky top-20">
              <ScrollArea className="h-[calc(100vh-180px)]">
                <div className="p-3 space-y-1">
                  {Object.entries(groups).map(([group, items]) => (
                    <div key={group} className="mb-3">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground px-3 py-2">{group}</p>
                      {items.map((item) => (
                        <button
                          key={item.id}
                          onClick={() => setActiveTab(item.id)}
                          className={cn(
                            "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all group",
                            activeTab === item.id
                              ? "bg-primary text-primary-foreground shadow-sm"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <item.icon className={cn("h-4 w-4 shrink-0", activeTab === item.id ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground")} />
                          <div className="text-left min-w-0">
                            <p className="font-medium truncate">{item.label}</p>
                            <p className={cn("text-[10px] truncate", activeTab === item.id ? "text-primary-foreground/70" : "text-muted-foreground/70")}>{item.description}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </Card>
          </aside>

          {/* Content Area */}
          <div className="flex-1 min-w-0 space-y-4">
            {/* Section Header */}
            <div className="flex items-center gap-3 pb-2 border-b border-border">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <currentTab.icon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-bold">{currentTab.label}</h2>
                <p className="text-xs text-muted-foreground">{currentTab.description}</p>
              </div>
            </div>

            {/* ===== GENERAL ===== */}
            {activeTab === "general" && (
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary" /> Thông tin cơ bản
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Tên website</Label>
                        <Input value={settings.site_name || ""} onChange={(e) => setSettings({ ...settings, site_name: e.target.value })} placeholder="SMM Panel VN" />
                      </div>
                      <div className="space-y-2">
                        <Label>Đơn vị tiền tệ hiển thị</Label>
                        <Input value={settings.currency || "VND"} onChange={(e) => setSettings({ ...settings, currency: e.target.value })} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Thông báo hệ thống (hiển thị trên Dashboard user)</Label>
                      <Textarea value={settings.system_notice || ""} onChange={(e) => setSettings({ ...settings, system_notice: e.target.value })} placeholder="Nội dung thông báo..." rows={3} />
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                      <div>
                        <Label className="text-sm font-medium">Hiển thị mục "Bạn cần hỗ trợ?" trên Dashboard</Label>
                        <p className="text-[10px] text-muted-foreground">Ẩn/hiện phần liên kết hỗ trợ cho người dùng</p>
                      </div>
                      <Switch
                        checked={settings.show_support_section !== "false"}
                        onCheckedChange={(v) => {
                          setSettings({ ...settings, show_support_section: v ? "true" : "false" });
                          saveSetting("show_support_section", v ? "true" : "false");
                        }}
                      />
                    </div>
                    <Button onClick={() => saveMultipleSettings(["site_name", "currency", "system_notice"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu cài đặt
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-primary" /> Cấu hình tiền tệ & tính giá
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-2">
                        <Label>Tiền tệ nhà cung cấp</Label>
                        <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={settings.provider_currency || "USD"} onChange={(e) => setSettings({ ...settings, provider_currency: e.target.value })}>
                          <option value="USD">USD - Đô la Mỹ ($)</option>
                          <option value="EUR">EUR - Euro (€)</option>
                          <option value="GBP">GBP - Bảng Anh (£)</option>
                          <option value="CNY">CNY - Nhân dân tệ (¥)</option>
                          <option value="JPY">JPY - Yên Nhật (¥)</option>
                          <option value="KRW">KRW - Won Hàn Quốc (₩)</option>
                          <option value="THB">THB - Baht Thái (฿)</option>
                          <option value="IDR">IDR - Rupiah Indonesia (Rp)</option>
                          <option value="MYR">MYR - Ringgit Malaysia (RM)</option>
                          <option value="RUB">RUB - Rúp Nga (₽)</option>
                          <option value="INR">INR - Rupee Ấn Độ (₹)</option>
                          <option value="VND">VND - Việt Nam Đồng (₫)</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label>Tiền tệ bán (hiển thị cho khách)</Label>
                        <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={settings.local_currency || "VND"} onChange={(e) => setSettings({ ...settings, local_currency: e.target.value })}>
                          <option value="VND">VND - Việt Nam Đồng (₫)</option>
                          <option value="USD">USD - Đô la Mỹ ($)</option>
                          <option value="EUR">EUR - Euro (€)</option>
                          <option value="GBP">GBP - Bảng Anh (£)</option>
                          <option value="CNY">CNY - Nhân dân tệ (¥)</option>
                          <option value="JPY">JPY - Yên Nhật (¥)</option>
                          <option value="KRW">KRW - Won Hàn Quốc (₩)</option>
                          <option value="THB">THB - Baht Thái (฿)</option>
                          <option value="IDR">IDR - Rupiah Indonesia (Rp)</option>
                          <option value="MYR">MYR - Ringgit Malaysia (RM)</option>
                          <option value="RUB">RUB - Rúp Nga (₽)</option>
                          <option value="INR">INR - Rupee Ấn Độ (₹)</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label>Tỷ giá (1 {settings.provider_currency || "USD"} = ? {settings.local_currency || "VND"})</Label>
                        <Input type="number" value={settings.currency_rate || "25000"} onChange={(e) => setSettings({ ...settings, currency_rate: e.target.value })} />
                      </div>
                      <div className="space-y-2">
                        <Label>Chế độ tính giá</Label>
                        <select className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm" value={settings.pricing_mode || "per_1000"} onChange={(e) => setSettings({ ...settings, pricing_mode: e.target.value })}>
                          <option value="per_1000">Giá / 1.000 lượt</option>
                          <option value="per_1">Giá / 1 lượt</option>
                        </select>
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/50 border text-sm space-y-1">
                      <p className="font-medium flex items-center gap-1.5"><Database className="h-3.5 w-3.5" /> Công thức tính giá bán:</p>
                      <p className="text-muted-foreground text-xs">
                        Giá bán = Giá gốc × Tỷ giá × (1 + Markup%)
                        {settings.pricing_mode === "per_1" ? " ÷ 1000 (hiển thị /1 lượt)" : " (hiển thị /1000 lượt)"}
                      </p>
                      <p className="text-muted-foreground text-xs">VD: $0.5/1000 × {settings.currency_rate || "25000"} × 1.20 = {new Intl.NumberFormat("vi-VN").format(0.5 * (parseFloat(settings.currency_rate) || 25000) * 1.2)} {settings.local_currency || "VND"}/1000</p>
                      {settings.pricing_mode === "per_1" && (
                        <p className="text-primary text-xs font-medium">→ Hiển thị cho khách: {new Intl.NumberFormat("vi-VN").format(0.5 * (parseFloat(settings.currency_rate) || 25000) * 1.2 / 1000)} {settings.local_currency || "VND"}/1 lượt</p>
                      )}
                    </div>
                    <Button onClick={() => saveMultipleSettings(["provider_currency", "local_currency", "currency_rate", "pricing_mode"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu cấu hình tiền tệ
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== SMM PANEL ===== */}
            {activeTab === "smm_panel" && (
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <LayoutGrid className="h-4 w-4 text-primary" /> Cài đặt SMM Panel
                    </CardTitle>
                    <CardDescription>Cấu hình các tính năng và tham số cho hệ thống SMM Panel</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* VAT Tax */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <span className="text-primary">%</span> Thuế VAT nếu có
                      </Label>
                      <div className="relative max-w-xs">
                        <Input
                          type="number"
                          min={0}
                          max={100}
                          value={settings.vat_percent || "0"}
                          onChange={(e) => setSettings({ ...settings, vat_percent: e.target.value })}
                          className="pr-10"
                          placeholder="0"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">%</span>
                      </div>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Nhập 0 nếu không muốn tính thuế VAT cho đơn hàng
                      </p>
                    </div>

                    <Separator />

                    {/* Require login to view services */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Shield className="h-4 w-4 text-primary" /> Yêu cầu đăng nhập để xem dịch vụ
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.require_login_services || "false"}
                        onChange={(e) => setSettings({ ...settings, require_login_services: e.target.value })}
                      >
                        <option value="false">TẮT - Không cần đăng nhập</option>
                        <option value="true">BẬT - Yêu cầu đăng nhập</option>
                      </select>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Bật tính năng này để yêu cầu khách hàng phải đăng nhập mới có thể xem danh sách dịch vụ
                      </p>
                    </div>

                    <Separator />

                    {/* Multiple Order */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Copy className="h-4 w-4 text-primary" /> ON/OFF Multiple Order
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.enable_multiple_order || "true"}
                        onChange={(e) => setSettings({ ...settings, enable_multiple_order: e.target.value })}
                      >
                        <option value="true">Bật</option>
                        <option value="false">Tắt</option>
                      </select>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Bật tính năng này để cho phép khách hàng đặt hàng nhiều lần trong cùng 1 đơn hàng
                      </p>
                    </div>

                    <Separator />

                    {/* Schedule Orders */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Clock className="h-4 w-4 text-primary" /> ON/OFF Đặt lịch đơn hàng
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.enable_schedule_order || "false"}
                        onChange={(e) => setSettings({ ...settings, enable_schedule_order: e.target.value })}
                      >
                        <option value="true">Bật</option>
                        <option value="false">Tắt</option>
                      </select>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Bật tính năng này để cho phép khách hàng đặt lịch đơn hàng
                      </p>
                    </div>

                    <Separator />

                    {/* Show maintenance services */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <AlertTriangle className="h-4 w-4 text-destructive" /> ON/OFF Hiển thị dịch vụ đang bảo trì ngoài trang khách
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.show_maintenance_services || "false"}
                        onChange={(e) => setSettings({ ...settings, show_maintenance_services: e.target.value })}
                      >
                        <option value="false">Tắt</option>
                        <option value="true">Bật</option>
                      </select>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Bật tính năng này để hiển thị dịch vụ đang bảo trì ngoài trang đặt hàng
                      </p>
                    </div>

                    <Separator />

                    {/* Data loading mode */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Database className="h-4 w-4 text-primary" /> Chế độ tải dữ liệu
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.data_loading_mode || "all"}
                        onChange={(e) => setSettings({ ...settings, data_loading_mode: e.target.value })}
                      >
                        <option value="all">All Data - Tải toàn bộ</option>
                        <option value="lazy">Lazy Load - Tải theo danh mục</option>
                      </select>
                      <div className="p-3 rounded-lg border bg-muted/30 max-w-lg">
                        <p className="text-xs font-medium text-primary">
                          {settings.data_loading_mode === "lazy" ? "Chế độ Lazy Load:" : "Chế độ All Data:"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {settings.data_loading_mode === "lazy"
                            ? "Chỉ tải dịch vụ khi người dùng chọn danh mục. Phù hợp cho website có nhiều hơn 500 dịch vụ. Tiết kiệm bandwidth nhưng chậm hơn khi chuyển danh mục."
                            : "Tải toàn bộ dịch vụ và chuyên mục ngay khi vào trang Order. Phù hợp cho website có ít hơn 500 dịch vụ. Tốc độ hiển thị nhanh nhưng tốn bandwidth ban đầu."
                          }
                        </p>
                      </div>
                    </div>

                    <Separator />

                    {/* AI Comment */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Bot className="h-4 w-4 text-primary" /> ON/OFF Tạo comment bằng AI
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.enable_ai_comment || "false"}
                        onChange={(e) => setSettings({ ...settings, enable_ai_comment: e.target.value })}
                      >
                        <option value="false">Tắt</option>
                        <option value="true">Bật</option>
                      </select>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Bật tính năng này để cho phép người dùng tạo comment bằng AI
                      </p>
                    </div>

                    <Separator />

                    {/* Show Comment Box */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <MessageSquare className="h-4 w-4 text-primary" /> ON/OFF Hiển thị ô bình luận
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.show_comment_box || "true"}
                        onChange={(e) => setSettings({ ...settings, show_comment_box: e.target.value })}
                      >
                        <option value="true">Bật</option>
                        <option value="false">Tắt</option>
                      </select>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Bật tính năng này để hiển thị ô nhập bình luận cho các dịch vụ bình luận. AI Comment sẽ tự động điền vào ô này.
                      </p>
                    </div>

                    <Separator />

                    {/* Accept orders on API error */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <AlertTriangle className="h-4 w-4 text-yellow-500" /> ON/OFF Vẫn nhận đơn nếu báo lỗi từ API
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.accept_order_on_api_error || "false"}
                        onChange={(e) => setSettings({ ...settings, accept_order_on_api_error: e.target.value })}
                      >
                        <option value="false">Tắt</option>
                        <option value="true">Bật</option>
                      </select>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Bật tính năng này nếu muốn hệ thống vẫn nhận đơn hàng ngay cả khi báo lỗi từ API
                      </p>
                    </div>

                    <Separator />

                    {/* Show Pricing Page */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Crown className="h-4 w-4 text-primary" /> ON/OFF Trang Bảng giá & Cấp bậc
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.show_pricing_page || "true"}
                        onChange={(e) => setSettings({ ...settings, show_pricing_page: e.target.value })}
                      >
                        <option value="true">Bật</option>
                        <option value="false">Tắt</option>
                      </select>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Bật/tắt trang Bảng giá & Cấp bậc trong menu sidebar người dùng
                      </p>
                    </div>

                    <Separator />

                    {/* ===== SERVICE PRICE DISPLAY MODE ===== */}
                    <div className="space-y-4">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <BarChart3 className="h-4 w-4 text-primary" /> Chế độ hiển thị giá dịch vụ
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Cấu hình cách hiển thị giá cho từng loại dịch vụ trên trang đặt hàng. "Giá /1" hoặc "Giá /1000".
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {[
                          { key: "price_display_default", label: "Default", icon: "📦" },
                          { key: "price_display_package", label: "Package", icon: "📋" },
                          { key: "price_display_custom_comments", label: "Custom Comments", icon: "💬" },
                          { key: "price_display_custom_comments_package", label: "Custom Comments Package", icon: "📝" },
                          { key: "price_display_mentions_with_hashtags", label: "Mentions with Hashtags", icon: "#️⃣" },
                          { key: "price_display_mentions_custom_list", label: "Mentions Custom List", icon: "📃" },
                          { key: "price_display_mentions_hashtags", label: "Mentions Hashtags", icon: "🏷️" },
                          { key: "price_display_mentions_user_followers", label: "Mentions User Followers", icon: "👥" },
                          { key: "price_display_mentions_media_likers", label: "Mentions Media Likers", icon: "❤️" },
                          { key: "price_display_poll", label: "Poll", icon: "📊" },
                          { key: "price_display_comment_replies", label: "Comment Replies", icon: "↩️" },
                          { key: "price_display_invites_from_groups", label: "Invites from Groups", icon: "👋" },
                          { key: "price_display_subscriptions", label: "Subscriptions", icon: "🔔" },
                          { key: "price_display_comment_likes", label: "Comment Likes", icon: "👍" },
                          { key: "price_display_seo", label: "SEO", icon: "🔍" },
                        ].map(({ key, label, icon }) => (
                          <div key={key} className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-base">{icon}</span>
                              <span className="text-xs font-medium truncate">{label}</span>
                            </div>
                            <select
                              className="w-28 rounded-md border border-input bg-background px-2 py-1 text-xs"
                              value={settings[key] || "per_1000"}
                              onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
                            >
                              <option value="per_1000">Giá /1000</option>
                              <option value="per_1">Giá /1</option>
                            </select>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Separator />

                    {/* ===== ORDER ID RANDOMIZATION ===== */}
                    <div className="space-y-4">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Key className="h-4 w-4 text-primary" /> Cấu hình Order ID
                      </Label>
                      <p className="text-xs text-muted-foreground">
                        Tùy chỉnh cách tạo mã đơn hàng hiển thị cho khách hàng. Giúp bảo mật thông tin số lượng đơn thực tế.
                      </p>

                      {/* Enable random order ID */}
                      <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                        <div>
                          <p className="text-sm font-medium">Bật Order ID ngẫu nhiên</p>
                          <p className="text-[10px] text-muted-foreground">Thay thế ID tự tăng bằng mã ngẫu nhiên</p>
                        </div>
                        <Switch
                          checked={settings.random_order_id_enabled === "true"}
                          onCheckedChange={(v) => setSettings({ ...settings, random_order_id_enabled: v ? "true" : "false" })}
                        />
                      </div>

                      {settings.random_order_id_enabled === "true" && (
                        <div className="grid gap-4 sm:grid-cols-3 p-4 rounded-lg border bg-background">
                          {/* Random type */}
                          <div className="space-y-2">
                            <Label className="text-xs font-medium">Kiểu ký tự</Label>
                            <select
                              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                              value={settings.random_order_id_type || "numeric"}
                              onChange={(e) => setSettings({ ...settings, random_order_id_type: e.target.value })}
                            >
                              <option value="numeric">Số (0-9)</option>
                              <option value="alphabetic">Chữ (A-Z)</option>
                              <option value="alphanumeric">Chữ + Số (A-Z, 0-9)</option>
                            </select>
                          </div>

                          {/* Length */}
                          <div className="space-y-2">
                            <Label className="text-xs font-medium">Độ dài ({settings.random_order_id_length || "8"} ký tự)</Label>
                            <Input
                              type="number"
                              min={6}
                              max={20}
                              value={settings.random_order_id_length || "8"}
                              onChange={(e) => setSettings({ ...settings, random_order_id_length: e.target.value })}
                              placeholder="8"
                            />
                            <p className="text-[10px] text-muted-foreground">Từ 6 đến 20 ký tự</p>
                          </div>

                          {/* Prefix */}
                          <div className="space-y-2">
                            <Label className="text-xs font-medium">Tiền tố (Prefix)</Label>
                            <Input
                              value={settings.random_order_id_prefix || ""}
                              onChange={(e) => setSettings({ ...settings, random_order_id_prefix: e.target.value })}
                              placeholder="VD: SMM-"
                              maxLength={10}
                            />
                            <p className="text-[10px] text-muted-foreground">Để trống nếu không cần. VD: SMM-, ORD-</p>
                          </div>
                        </div>
                      )}

                      {/* Preview */}
                      {settings.random_order_id_enabled === "true" && (
                        <div className="p-3 rounded-lg border bg-muted/30">
                          <p className="text-xs text-muted-foreground mb-1">Ví dụ Order ID:</p>
                          <div className="flex items-center gap-2">
                            <code className="text-sm font-mono font-bold text-primary">
                              {settings.random_order_id_prefix || ""}{(() => {
                                const len = parseInt(settings.random_order_id_length || "8");
                                const type = settings.random_order_id_type || "numeric";
                                const chars = type === "numeric" ? "0123456789" : type === "alphabetic" ? "ABCDEFGHIJKLMNOPQRSTUVWXYZ" : "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
                                return Array.from({ length: Math.min(len, 20) }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
                              })()}
                            </code>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-2">
                      <Button onClick={() => saveMultipleSettings([
                        "vat_percent", "require_login_services", "enable_multiple_order",
                        "enable_schedule_order", "show_maintenance_services", "data_loading_mode",
                        "enable_ai_comment", "show_comment_box", "accept_order_on_api_error",
                        "show_pricing_page",
                        "price_display_default", "price_display_package", "price_display_custom_comments",
                        "price_display_custom_comments_package", "price_display_mentions_with_hashtags",
                        "price_display_mentions_custom_list", "price_display_mentions_hashtags",
                        "price_display_mentions_user_followers", "price_display_mentions_media_likers",
                        "price_display_poll", "price_display_comment_replies", "price_display_invites_from_groups",
                        "price_display_subscriptions", "price_display_comment_likes", "price_display_seo",
                        "random_order_id_enabled", "random_order_id_type", "random_order_id_length", "random_order_id_prefix"
                      ])} className="gap-2">
                        <Save className="h-4 w-4" /> Lưu cài đặt SMM Panel
                      </Button>
                    </div>

                    {/* Cron Job URL for scheduled orders */}
                    {settings.enable_schedule_order === "true" && (
                      <div className="mt-4 p-4 rounded-xl border bg-muted/30 space-y-3">
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-primary" />
                          <Label className="text-sm font-semibold">Cron Job - Xử lý đơn lịch</Label>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Cấu hình cron job tại <a href="https://cron-job.org" target="_blank" rel="noopener noreferrer" className="text-primary underline font-medium">cron-job.org</a> (miễn phí) để tự động xử lý đơn đặt lịch.
                        </p>
                        <div className="space-y-2">
                          <Label className="text-xs text-muted-foreground">URL Endpoint:</Label>
                          <div className="flex gap-2">
                            <Input
                              readOnly
                              value={`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/process-scheduled-orders`}
                              className="text-xs font-mono bg-background"
                            />
                            <Button size="sm" variant="outline" onClick={() => copyToClipboard(`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/process-scheduled-orders`)}>
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                        <div className="text-xs text-muted-foreground space-y-1">
                          <p className="font-medium">Hướng dẫn cấu hình:</p>
                          <ol className="list-decimal list-inside space-y-0.5">
                            <li>Đăng ký tài khoản tại cron-job.org</li>
                            <li>Tạo Cron Job mới với URL ở trên</li>
                            <li>Method: <span className="font-mono text-primary">POST</span></li>
                            <li>Schedule: Mỗi 1-5 phút (<span className="font-mono">*/1 * * * *</span>)</li>
                            <li>Headers: không cần thêm</li>
                          </ol>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* ===== API & ORDER AUTOMATION ===== */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Zap className="h-4 w-4 text-primary" /> Tự động hóa đơn hàng & API
                    </CardTitle>
                    <CardDescription>Cấu hình rate limit, retry, fallback provider, auto-refund, giới hạn chi tiêu</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Rate Limiting */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Shield className="h-4 w-4 text-primary" /> Rate Limit API (request/phút)
                      </Label>
                      <div className="relative max-w-xs">
                        <Input
                          type="number"
                          min={10}
                          max={1000}
                          value={settings.api_rate_limit_per_minute || "60"}
                          onChange={(e) => setSettings({ ...settings, api_rate_limit_per_minute: e.target.value })}
                          className="pr-20"
                          placeholder="60"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">req/phút</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Giới hạn số request API mỗi user trong 1 phút. Chống spam & lạm dụng API.</p>
                    </div>

                    <Separator />

                    {/* Daily Spending Limit */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Wallet className="h-4 w-4 text-primary" /> Giới hạn chi tiêu/ngày (VND)
                      </Label>
                      <div className="relative max-w-xs">
                        <Input
                          type="number"
                          min={0}
                          value={settings.api_daily_spend_limit || "0"}
                          onChange={(e) => setSettings({ ...settings, api_daily_spend_limit: e.target.value })}
                          className="pr-12"
                          placeholder="0"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium text-muted-foreground">VND</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Nhập 0 để tắt. Giới hạn tổng chi tiêu qua API trong 1 ngày cho mỗi user.</p>
                    </div>

                    <Separator />

                    {/* Provider Retry */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <RefreshCw className="h-4 w-4 text-primary" /> Số lần thử lại khi NCC lỗi
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.api_provider_max_retries || "2"}
                        onChange={(e) => setSettings({ ...settings, api_provider_max_retries: e.target.value })}
                      >
                        <option value="0">Không thử lại</option>
                        <option value="1">1 lần</option>
                        <option value="2">2 lần (mặc định)</option>
                        <option value="3">3 lần</option>
                        <option value="5">5 lần</option>
                      </select>
                      <p className="text-xs text-muted-foreground">Số lần tự động thử lại khi gọi API nhà cung cấp bị lỗi/timeout (30s timeout).</p>
                    </div>

                    <Separator />

                    {/* Fallback Provider */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Server className="h-4 w-4 text-primary" /> ON/OFF Tự động chuyển NCC dự phòng
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.api_enable_fallback_provider || "false"}
                        onChange={(e) => setSettings({ ...settings, api_enable_fallback_provider: e.target.value })}
                      >
                        <option value="false">Tắt</option>
                        <option value="true">Bật</option>
                      </select>
                      <p className="text-xs text-muted-foreground">Khi NCC chính lỗi, tự động tìm NCC khác có dịch vụ tương tự để đặt đơn.</p>
                    </div>

                    <Separator />

                    {/* Auto Refund Cancelled */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <CreditCard className="h-4 w-4 text-green-500" /> ON/OFF Tự động hoàn tiền đơn bị HỦY
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.auto_refund_cancelled || "true"}
                        onChange={(e) => setSettings({ ...settings, auto_refund_cancelled: e.target.value })}
                      >
                        <option value="true">Bật (mặc định)</option>
                        <option value="false">Tắt</option>
                      </select>
                      <p className="text-xs text-muted-foreground">Tự động hoàn tiền khi NCC báo đơn bị cancelled.</p>
                    </div>

                    <Separator />

                    {/* Auto Refund Partial */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <CreditCard className="h-4 w-4 text-yellow-500" /> ON/OFF Tự động hoàn tiền đơn PARTIAL
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.auto_refund_partial || "false"}
                        onChange={(e) => setSettings({ ...settings, auto_refund_partial: e.target.value })}
                      >
                        <option value="false">Tắt (mặc định)</option>
                        <option value="true">Bật</option>
                      </select>
                      <p className="text-xs text-muted-foreground">Tự động hoàn tiền phần chưa chạy khi NCC báo đơn partial.</p>
                    </div>

                    <Separator />

                    {/* Order Status Sync Batch Size */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Database className="h-4 w-4 text-primary" /> Batch size đồng bộ trạng thái
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.order_status_batch_size || "100"}
                        onChange={(e) => setSettings({ ...settings, order_status_batch_size: e.target.value })}
                      >
                        <option value="50">50 đơn/lần</option>
                        <option value="100">100 đơn/lần (mặc định)</option>
                        <option value="200">200 đơn/lần</option>
                        <option value="500">500 đơn/lần</option>
                      </select>
                      <p className="text-xs text-muted-foreground">Số đơn hàng kiểm tra mỗi lần chạy cron đồng bộ trạng thái.</p>
                    </div>

                    <div className="pt-2">
                      <Button onClick={() => saveMultipleSettings([
                        "api_rate_limit_per_minute", "api_daily_spend_limit", "api_provider_max_retries",
                        "api_enable_fallback_provider", "auto_refund_cancelled", "auto_refund_partial",
                        "order_status_batch_size", "auto_order_status_sync",
                        "api_ip_whitelist_enabled", "loyalty_enabled", "loyalty_points_rate",
                        "loyalty_redeem_rate", "loyalty_min_redeem"
                      ])} className="gap-2">
                        <Save className="h-4 w-4" /> Lưu cài đặt tự động hóa
                      </Button>
                    </div>

                    <Separator />

                    {/* IP Whitelist */}
                    <div className="space-y-2">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Shield className="h-4 w-4 text-primary" /> ON/OFF IP Whitelist cho API
                      </Label>
                      <select
                        className="w-full max-w-xs rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={settings.api_ip_whitelist_enabled || "false"}
                        onChange={(e) => setSettings({ ...settings, api_ip_whitelist_enabled: e.target.value })}
                      >
                        <option value="false">Tắt</option>
                        <option value="true">Bật</option>
                      </select>
                      <p className="text-xs text-muted-foreground">Khi bật, user phải thêm IP vào whitelist tại trang API Docs mới gọi được API.</p>
                    </div>

                    <Separator />

                    {/* Loyalty Points Config */}
                    <div className="space-y-4">
                      <Label className="flex items-center gap-2 text-sm font-semibold">
                        <Crown className="h-4 w-4 text-primary" /> Điểm thưởng (Loyalty Points)
                      </Label>
                      <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                        <div>
                          <p className="text-sm font-medium">Bật chương trình điểm thưởng</p>
                          <p className="text-[10px] text-muted-foreground">Người dùng tích điểm khi đơn hoàn thành, đổi điểm ra số dư</p>
                        </div>
                        <Switch
                          checked={settings.loyalty_enabled !== "false"}
                          onCheckedChange={(v) => {
                            setSettings({ ...settings, loyalty_enabled: v ? "true" : "false" });
                            saveSetting("loyalty_enabled", v ? "true" : "false");
                          }}
                        />
                      </div>
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-2">
                          <Label className="text-xs">Điểm / 1.000₫ chi tiêu</Label>
                          <Input type="number" min={0} value={settings.loyalty_points_rate || "1"} onChange={(e) => setSettings({ ...settings, loyalty_points_rate: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Giá trị 1 điểm (VND)</Label>
                          <Input type="number" min={1} value={settings.loyalty_redeem_rate || "10"} onChange={(e) => setSettings({ ...settings, loyalty_redeem_rate: e.target.value })} />
                        </div>
                        <div className="space-y-2">
                          <Label className="text-xs">Tối thiểu đổi (điểm)</Label>
                          <Input type="number" min={1} value={settings.loyalty_min_redeem || "100"} onChange={(e) => setSettings({ ...settings, loyalty_min_redeem: e.target.value })} />
                        </div>
                      </div>
                    </div>

                    {/* Order Status Sync Cron */}
                    <div className="p-4 rounded-xl border bg-muted/30 space-y-3">
                      <div className="flex items-center gap-2">
                        <RefreshCw className="h-4 w-4 text-primary" />
                        <Label className="text-sm font-semibold">Cron Job - Đồng bộ trạng thái đơn hàng</Label>
                      </div>
                      <div className="flex items-center justify-between p-3 rounded-lg border bg-background">
                        <div>
                          <p className="text-sm font-medium">Bật đồng bộ trạng thái tự động</p>
                          <p className="text-[10px] text-muted-foreground">Tự động kiểm tra & cập nhật trạng thái đơn từ NCC</p>
                        </div>
                        <Switch
                          checked={settings.auto_order_status_sync !== "false"}
                          onCheckedChange={(v) => { saveSetting("auto_order_status_sync", v ? "true" : "false"); }}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">URL Endpoint:</Label>
                        <div className="flex gap-2">
                          <Input
                            readOnly
                            value={`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/order-status-sync`}
                            className="text-xs font-mono bg-background"
                          />
                          <Button size="sm" variant="outline" onClick={() => copyToClipboard(`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/order-status-sync`)}>
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground space-y-1">
                        <p className="font-medium">Hướng dẫn:</p>
                        <ol className="list-decimal list-inside space-y-0.5">
                          <li>Tạo Cron Job tại <a href="https://cron-job.org" target="_blank" rel="noopener noreferrer" className="text-primary underline">cron-job.org</a></li>
                          <li>Method: <span className="font-mono text-primary">POST</span></li>
                          <li>Schedule: Mỗi 5-15 phút (<span className="font-mono">*/5 * * * *</span>)</li>
                        </ol>
                      </div>

                      {/* Manual trigger */}
                      <div className="flex items-center gap-3">
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5"
                          disabled={syncing}
                          onClick={async () => {
                            setSyncing(true);
                            try {
                              const result = await invokeAdminFunction("order-status-sync", { source: "admin_manual" });
                              if (result.success) {
                                toast({ title: "✅ Đồng bộ trạng thái hoàn tất!", description: `Tổng: ${result.total} | Cập nhật: ${result.updated} | Hoàn tiền: ${result.refunded} | Lỗi: ${result.errors}` });
                                fetchSettings();
                              } else if (result.skipped) {
                                toast({ title: "⏭️ Bỏ qua", description: result.reason });
                              } else {
                                toast({ title: "Lỗi", description: result.error, variant: "destructive" });
                              }
                            } catch {
                              toast({ title: "Lỗi kết nối", variant: "destructive" });
                            }
                            setSyncing(false);
                          }}
                        >
                          <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
                          Chạy thủ công ngay
                        </Button>
                      </div>

                      {/* Last sync info */}
                      {settings.order_status_sync_last_run && (
                        <div className="p-3 rounded-lg border bg-background text-xs space-y-1">
                          <div className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                            <span className="text-muted-foreground">Lần chạy cuối:</span>
                            <span className="font-medium">{new Date(settings.order_status_sync_last_run).toLocaleString("vi-VN")}</span>
                          </div>
                          {settings.order_status_sync_last_result && (() => {
                            try {
                              const r = JSON.parse(settings.order_status_sync_last_result);
                              return (
                                <div className="flex gap-3 mt-1">
                                  <span>Tổng: <strong>{r.total}</strong></span>
                                  <span>Cập nhật: <strong>{r.updated}</strong></span>
                                  <span>Hoàn tiền: <strong>{r.refunded}</strong></span>
                                  <span>Lỗi: <strong>{r.errors}</strong></span>
                                </div>
                              );
                            } catch { return null; }
                          })()}
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== PRICING CONFIG ===== */}
            {activeTab === "pricing_config" && (
              <PricingConfigTab settings={settings} setSettings={setSettings} saveSetting={saveSetting} saveMultipleSettings={saveMultipleSettings} toast={toast} />
            )}

            {/* ===== MENU CONFIG ===== */}
            {activeTab === "menu_config" && (
              <MenuConfigTab />
            )}

            {/* ===== CRON JOBS ===== */}
            {activeTab === "cron_jobs" && (
              <CronJobsTab />
            )}

            {/* ===== HOMEPAGE ===== */}
            {activeTab === "homepage" && (
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-base flex items-center gap-2"><Globe className="h-4 w-4 text-primary" /> Tùy chỉnh trang chủ</CardTitle>
                  <CardDescription>Chỉnh sửa nội dung hero section và CTA trên trang chủ</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Tiêu đề Hero</Label>
                      <Input value={settings.hero_title || ""} onChange={(e) => setSettings({ ...settings, hero_title: e.target.value })} placeholder="Tăng tương tác mạng xã hội" />
                    </div>
                    <div className="space-y-2">
                      <Label>Badge text</Label>
                      <Input value={settings.hero_badge || ""} onChange={(e) => setSettings({ ...settings, hero_badge: e.target.value })} placeholder="Nền tảng SMM #1 Việt Nam" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Mô tả Hero</Label>
                    <Textarea value={settings.hero_description || ""} onChange={(e) => setSettings({ ...settings, hero_description: e.target.value })} placeholder="Facebook, Instagram, TikTok, YouTube..." rows={2} />
                  </div>
                  <Separator />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label>Tiêu đề CTA cuối trang</Label>
                      <Input value={settings.cta_title || ""} onChange={(e) => setSettings({ ...settings, cta_title: e.target.value })} placeholder="Sẵn sàng tăng tương tác?" />
                    </div>
                    <div className="space-y-2">
                      <Label>Mô tả CTA</Label>
                      <Input value={settings.cta_description || ""} onChange={(e) => setSettings({ ...settings, cta_description: e.target.value })} placeholder="Đăng ký miễn phí..." />
                    </div>
                  </div>
                  <Button onClick={() => saveMultipleSettings(["hero_title", "hero_badge", "hero_description", "cta_title", "cta_description"])} className="gap-2">
                    <Save className="h-4 w-4" /> Lưu trang chủ
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* ===== SEO & ANALYTICS ===== */}
            {activeTab === "seo" && (
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4 text-primary" /> Meta Tags (SEO)</CardTitle>
                    <CardDescription>Cấu hình Open Graph, meta description cho SEO website</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <p className="text-xs text-primary">ℹ️ Các mục Meta OG bên dưới giúp tối ưu SEO khi chia sẻ link website trên mạng xã hội. <a href="https://ogp.me/" target="_blank" rel="noopener noreferrer" className="underline font-medium">Tìm hiểu thêm</a></p>
                    </div>
                    <div className="space-y-2">
                      <Label>Tiêu đề web (title)</Label>
                      <Input value={settings.seo_title || ""} onChange={(e) => setSettings({ ...settings, seo_title: e.target.value })} placeholder="SMM Panel - Tăng tương tác MXH" />
                    </div>
                    <div className="space-y-2">
                      <Label>Mô tả (meta description)</Label>
                      <Textarea value={settings.seo_description || ""} onChange={(e) => setSettings({ ...settings, seo_description: e.target.value })} placeholder="Tăng like, follow, view, comment nhanh chóng..." rows={2} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Meta: og:title</Label>
                        <Input value={settings.og_title || ""} onChange={(e) => setSettings({ ...settings, og_title: e.target.value })} placeholder="Tên hiển thị khi share" />
                      </div>
                      <div className="space-y-2">
                        <Label>Meta: og:site_name</Label>
                        <Input value={settings.og_site_name || ""} onChange={(e) => setSettings({ ...settings, og_site_name: e.target.value })} placeholder="SMM Panel" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Meta: og:description</Label>
                      <Textarea value={settings.og_description || ""} onChange={(e) => setSettings({ ...settings, og_description: e.target.value })} placeholder="Giải pháp tăng tương tác MXH cao cấp..." rows={2} />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Meta: og:type</Label>
                        <Input value={settings.og_type || "website"} onChange={(e) => setSettings({ ...settings, og_type: e.target.value })} placeholder="website" />
                      </div>
                      <div className="space-y-2">
                        <Label>Meta: og:url</Label>
                        <Input value={settings.og_url || ""} onChange={(e) => setSettings({ ...settings, og_url: e.target.value })} placeholder="https://yoursite.com/" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Meta: og:keywords</Label>
                      <Input value={settings.og_keywords || ""} onChange={(e) => setSettings({ ...settings, og_keywords: e.target.value })} placeholder="smm panel, tăng tương tác, like, follow..." />
                    </div>
                    <div className="space-y-2">
                      <Label>Meta: og:image</Label>
                      <Input value={settings.og_image || ""} onChange={(e) => setSettings({ ...settings, og_image: e.target.value })} placeholder="https://yoursite.com/og-image.png" />
                    </div>
                    <div className="space-y-2">
                      <Label>Meta: Google-Site-Verification</Label>
                      <Input value={settings.google_site_verification || ""} onChange={(e) => setSettings({ ...settings, google_site_verification: e.target.value })} placeholder="googled82df5a7610ad706.html" />
                    </div>
                    <Button onClick={() => saveMultipleSettings(["seo_title", "seo_description", "og_title", "og_site_name", "og_description", "og_type", "og_url", "og_keywords", "og_image", "google_site_verification"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu Meta SEO
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2"><LayoutGrid className="h-4 w-4 text-primary" /> Google Analytics & Tag Manager</CardTitle>
                    <CardDescription>Tích hợp theo dõi và phân tích</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label className="flex items-center gap-1.5">Google Analytics ID <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">G-XXXXXXXXXX</span></Label>
                        <Input value={settings.google_analytics_id || ""} onChange={(e) => setSettings({ ...settings, google_analytics_id: e.target.value })} placeholder="G-XXXXXXXXXX" />
                      </div>
                      <div className="space-y-2">
                        <Label className="flex items-center gap-1.5">Google Tag Manager ID <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">GTM-XXXXXXX</span></Label>
                        <Input value={settings.google_tag_manager_id || ""} onChange={(e) => setSettings({ ...settings, google_tag_manager_id: e.target.value })} placeholder="GTM-XXXXXXX" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>ID thẻ quảng cáo Google (Google Ads)</Label>
                      <Input value={settings.google_ads_id || ""} onChange={(e) => setSettings({ ...settings, google_ads_id: e.target.value })} placeholder="AW-XXXXXXXXX" />
                    </div>
                    <Button onClick={() => saveMultipleSettings(["google_analytics_id", "google_tag_manager_id", "google_ads_id"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu Analytics
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== CONTACT INFO ===== */}
            {activeTab === "contact_info" && (
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2"><Smartphone className="h-4 w-4 text-primary" /> Thông tin liên hệ hỗ trợ</CardTitle>
                    <CardDescription>Cấu hình các kênh liên hệ hiển thị trên widget hỗ trợ nhanh</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>SĐT Zalo</Label>
                        <Input value={settings.contact_zalo || ""} onChange={(e) => setSettings({ ...settings, contact_zalo: e.target.value })} placeholder="0973898894" />
                      </div>
                      <div className="space-y-2">
                        <Label>Số điện thoại Admin (để khách liên hệ)</Label>
                        <Input value={settings.contact_phone || ""} onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })} placeholder="0973898894" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Link FanPage Facebook</Label>
                      <Input value={settings.contact_facebook || ""} onChange={(e) => setSettings({ ...settings, contact_facebook: e.target.value })} placeholder="https://www.facebook.com/fanpage" />
                    </div>
                    <div className="space-y-2">
                      <Label>Link Telegram</Label>
                      <Input value={settings.contact_telegram || ""} onChange={(e) => setSettings({ ...settings, contact_telegram: e.target.value })} placeholder="https://t.me/username" />
                    </div>
                    <div className="space-y-2">
                      <Label>Link Video hướng dẫn mua tên miền và tạo website</Label>
                      <Input value={settings.video_domain_guide || ""} onChange={(e) => setSettings({ ...settings, video_domain_guide: e.target.value })} placeholder="https://youtu.be/xxxxx" />
                    </div>
                    <div className="space-y-2">
                      <Label>Video hướng cách thức hoạt động và cấu hình website</Label>
                      <Input value={settings.video_config_guide || ""} onChange={(e) => setSettings({ ...settings, video_config_guide: e.target.value })} placeholder="https://youtu.be/xxxxx" />
                    </div>
                    <Button onClick={() => saveMultipleSettings(["contact_zalo", "contact_phone", "contact_facebook", "contact_telegram", "video_domain_guide", "video_config_guide"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu liên hệ
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4 text-primary" /> Chân trang & Bản quyền</CardTitle>
                    <CardDescription>Tùy chỉnh nội dung footer hiển thị cuối mỗi trang</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label>Nội dung chân trang (HTML)</Label>
                      <Input value={settings.footer_text || ""} onChange={(e) => setSettings({ ...settings, footer_text: e.target.value })} placeholder="Liên hệ: hotline@example.com | Zalo: 0123456789" />
                      <p className="text-[10px] text-muted-foreground">Hỗ trợ HTML: &lt;b&gt;, &lt;a&gt;, &lt;span&gt;...</p>
                    </div>
                    <div className="space-y-2">
                      <Label>Bản quyền (Copyright)</Label>
                      <Input value={settings.footer_copyright || ""} onChange={(e) => setSettings({ ...settings, footer_copyright: e.target.value })} placeholder={`© ${new Date().getFullYear()} SMM Panel. All rights reserved.`} />
                    </div>
                    <Button onClick={() => saveMultipleSettings(["footer_text", "footer_copyright"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu chân trang
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== BANK ACCOUNTS ===== */}
            {activeTab === "banks" && (
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle className="text-base flex items-center gap-2">
                          <Building2 className="h-4 w-4 text-primary" /> Tài khoản ngân hàng
                        </CardTitle>
                        <CardDescription>Quản lý tài khoản nhận thanh toán</CardDescription>
                      </div>
                      <Button onClick={() => openBankDialog()} size="sm" className="gap-1.5">
                        <Plus className="h-4 w-4" /> Thêm mới
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Quick settings */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                        <div className="flex items-center gap-2">
                          <Radio className="h-4 w-4 text-primary" />
                          <span className="text-sm font-medium">Hiển thị ngẫu nhiên 1 ngân hàng</span>
                        </div>
                        <Switch checked={settings.bank_random_display === "true"} onCheckedChange={async (v) => { await saveSetting("bank_random_display", v ? "true" : "false"); }} />
                      </div>
                      <div className="p-3 rounded-lg border bg-muted/30 space-y-3">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" />
                          <span className="text-sm font-medium">Cấu hình cú pháp nạp tiền</span>
                        </div>
                        <div className="space-y-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="deposit_syntax_mode"
                              checked={(settings.deposit_syntax_mode || "classic") === "classic"}
                              onChange={() => { setSettings({ ...settings, deposit_syntax_mode: "classic" }); saveSetting("deposit_syntax_mode", "classic"); }}
                              className="accent-primary"
                            />
                            <span className="text-sm">Cú pháp + tên đăng nhập</span>
                          </label>
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="radio"
                              name="deposit_syntax_mode"
                              checked={settings.deposit_syntax_mode === "per_user"}
                              onChange={() => { setSettings({ ...settings, deposit_syntax_mode: "per_user" }); saveSetting("deposit_syntax_mode", "per_user"); }}
                              className="accent-primary"
                            />
                            <span className="text-sm">Tùy biến theo user</span>
                          </label>
                        </div>
                        {(settings.deposit_syntax_mode || "classic") === "classic" && (
                          <div className="flex gap-2">
                            <Input value={settings.deposit_syntax || "NAP {username}"} onChange={(e) => setSettings({ ...settings, deposit_syntax: e.target.value })} className="text-xs" />
                            <Button size="sm" variant="outline" onClick={() => saveSetting("deposit_syntax", settings.deposit_syntax || "NAP {username}")}>
                              <Save className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-xs text-muted-foreground space-y-1">
                          <p className="font-medium text-primary">Có hai kiểu cú pháp nạp tiền:</p>
                          <ul className="list-disc list-inside space-y-1">
                            <li><strong>Cú pháp + tên đăng nhập:</strong> Dùng cú pháp cố định + tên đăng nhập user.</li>
                            <li><strong>Tùy biến theo user:</strong> Mỗi user có nội dung CK riêng theo họ tên + "chuyen tien". VD: "nguyen van nam chuyen tien"</li>
                          </ul>
                        </div>
                      </div>
                    </div>

                    <Separator />

                    {/* Bank cards for mobile, table for desktop */}
                    <div className="hidden sm:block overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Ngân hàng</TableHead>
                            <TableHead>Số tài khoản</TableHead>
                            <TableHead>Chủ TK</TableHead>
                            <TableHead className="text-center">Trạng thái</TableHead>
                            <TableHead className="text-right">Hành động</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {banks.length === 0 ? (
                            <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Chưa có tài khoản ngân hàng</TableCell></TableRow>
                          ) : banks.map((b) => (
                            <TableRow key={b.id}>
                              <TableCell>
                                <div className="flex items-center gap-2.5">
                                  <img src={`https://api.vietqr.io/img/${b.bank_code}.png`} alt={b.bank_name} className="h-8 w-auto object-contain max-w-[60px]" onError={(e) => (e.currentTarget.style.display = "none")} />
                                  <div>
                                    <p className="font-medium text-sm">{b.bank_name}</p>
                                    <p className="text-[10px] text-muted-foreground">{b.bank_code}</p>
                                  </div>
                                </div>
                              </TableCell>
                              <TableCell><code className="text-xs bg-muted px-2 py-0.5 rounded">{b.account_number}</code></TableCell>
                              <TableCell><span className="text-sm font-medium">{b.account_name}</span></TableCell>
                              <TableCell className="text-center">
                                <Switch checked={b.is_active} onCheckedChange={async (v) => { await supabase.from("bank_accounts").update({ is_active: v }).eq("id", b.id); fetchBanks(); }} />
                              </TableCell>
                              <TableCell className="text-right">
                                <div className="flex justify-end gap-1">
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openBankDialog(b)}><Edit className="h-3.5 w-3.5" /></Button>
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => deleteBank(b.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>

                    {/* Mobile cards */}
                    <div className="sm:hidden space-y-3">
                      {banks.map((b) => (
                        <div key={b.id} className="p-3 rounded-lg border space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <img src={`https://api.vietqr.io/img/${b.bank_code}.png`} alt={b.bank_name} className="h-6 w-auto" onError={(e) => (e.currentTarget.style.display = "none")} />
                              <span className="font-medium text-sm">{b.bank_name}</span>
                            </div>
                            <Switch checked={b.is_active} onCheckedChange={async (v) => { await supabase.from("bank_accounts").update({ is_active: v }).eq("id", b.id); fetchBanks(); }} />
                          </div>
                          <div className="text-xs space-y-1 text-muted-foreground">
                            <p>STK: <code className="bg-muted px-1 rounded">{b.account_number}</code></p>
                            <p>Chủ TK: <span className="font-medium text-foreground">{b.account_name}</span></p>
                          </div>
                          <div className="flex gap-1 pt-1">
                            <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => openBankDialog(b)}><Edit className="h-3 w-3 mr-1" /> Sửa</Button>
                            <Button variant="outline" size="sm" className="h-7 text-xs text-destructive" onClick={() => deleteBank(b.id)}><Trash2 className="h-3 w-3 mr-1" /> Xóa</Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== AUTOBANK SEPAY ===== */}
            {activeTab === "autobank" && (
              <div className="space-y-4">
                {/* Master Status Card */}
                <Card className={cn("border-2 transition-colors", sepayEnabled ? "border-green-500/30 bg-green-500/5" : "border-border")}>
                  <CardContent className="py-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={cn("h-12 w-12 rounded-xl flex items-center justify-center", sepayEnabled ? "bg-green-500/10" : "bg-muted")}>
                          <Zap className={cn("h-6 w-6", sepayEnabled ? "text-green-500" : "text-muted-foreground")} />
                        </div>
                        <div>
                          <p className="font-bold text-base">SePay Autobank</p>
                          <p className="text-xs text-muted-foreground">Nạp tiền tự động qua SePay Webhook</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant={sepayEnabled ? "default" : "secondary"} className={cn(sepayEnabled && "bg-green-500 hover:bg-green-600")}>
                          {sepayEnabled ? "Đang bật" : "Đã tắt"}
                        </Badge>
                        <Switch checked={sepayEnabled} onCheckedChange={async (v) => { await saveSetting("sepay_autobank_enabled", v ? "true" : "false"); }} />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Setup Guide */}
                <Collapsible open={sepayOpen} onOpenChange={setSepayOpen}>
                  <Card>
                    <CollapsibleTrigger asChild>
                      <CardHeader className="cursor-pointer hover:bg-muted/30 transition-colors pb-4">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-base flex items-center gap-2">
                            <FileText className="h-4 w-4 text-primary" /> Hướng dẫn cấu hình SePay
                          </CardTitle>
                          {sepayOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                        </div>
                      </CardHeader>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <CardContent className="pt-0">
                        <div className="space-y-3 text-sm">
                          <div className="grid sm:grid-cols-2 gap-3">
                            <div className="p-3 rounded-lg border border-green-500/30 bg-green-500/5">
                              <p className="text-green-600 dark:text-green-400 font-semibold text-xs mb-1">✅ Ưu điểm</p>
                              <p className="text-xs text-muted-foreground">Hỗ trợ tất cả ngân hàng, tốc độ auto cực nhanh</p>
                            </div>
                            <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/5">
                              <p className="text-destructive font-semibold text-xs mb-1">⚠️ Nhược điểm</p>
                              <p className="text-xs text-muted-foreground">Giá thành rất cao</p>
                            </div>
                          </div>

                          <ol className="list-decimal ml-4 space-y-3 text-muted-foreground text-xs">
                            <li>Đăng ký SePay tại <a href="https://my.sepay.vn" target="_blank" className="text-primary underline inline-flex items-center gap-1">my.sepay.vn <ExternalLink className="h-3 w-3" /></a></li>
                            <li>Vào tích hợp ngân hàng tại <a href="https://my.sepay.vn/bankaccount" target="_blank" className="text-primary underline inline-flex items-center gap-1">my.sepay.vn/bankaccount <ExternalLink className="h-3 w-3" /></a>
                              <div className="mt-1 p-2 rounded-lg bg-destructive/5 border border-destructive/20">
                                <p className="text-destructive flex items-center gap-1.5 text-[11px]"><AlertTriangle className="h-3 w-3" /> Một số ngân hàng khó cấu hình. Liên hệ SePay nếu lỗi.</p>
                              </div>
                            </li>
                            <li>
                              Vào tích hợp Webhook và cấu hình:
                              <div className="mt-2 space-y-1.5 pl-3 border-l-2 border-primary/30">
                                <p>🏷️ Tên: <span className="text-primary">Tự do</span></p>
                                <p>⚡ Khi: <span className="text-primary">Có tiền vào</span></p>
                                <p>🏛️ TK ngân hàng: <span className="text-primary">Ngân hàng vừa thêm</span></p>
                                <p>✅ WebHooks xác thực thanh toán: <span className="text-primary">Có</span></p>
                                <p>🔑 Kiểu chứng thực: <span className="text-primary">API key</span></p>
                                <p>📋 Content type: <span className="text-primary">application/json</span></p>
                              </div>
                            </li>
                          </ol>
                        </div>
                      </CardContent>
                    </CollapsibleContent>
                  </Card>
                </Collapsible>

                {/* Webhook URL */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Plug className="h-4 w-4 text-primary" /> Webhook URL
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex gap-2">
                      <Input value={webhookUrl} readOnly className="font-mono text-xs bg-muted/30" />
                      <Button variant="outline" size="sm" onClick={() => copyToClipboard(webhookUrl)} className="gap-1.5 shrink-0">
                        <Copy className="h-3.5 w-3.5" /> Copy
                      </Button>
                    </div>
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                      <div className="flex items-center gap-2">
                        <Send className="h-4 w-4 text-primary" />
                        <div>
                          <p className="text-sm font-medium">Gửi Telegram khi nạp tiền thành công</p>
                          <p className="text-[11px] text-muted-foreground">Tự động thông báo qua Telegram</p>
                        </div>
                      </div>
                      <Switch checked={settings.telegram_notify_deposit !== "false"} onCheckedChange={async (v) => { await saveSetting("telegram_notify_deposit", v ? "true" : "false"); }} />
                    </div>
                  </CardContent>
                </Card>

                {/* SePay API Key */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Key className="h-4 w-4 text-primary" /> API Key xác thực Webhook
                    </CardTitle>
                    <CardDescription>Tạo API Key riêng và dán vào cấu hình Webhook trên SePay để xác thực giao dịch</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Current key display */}
                    <div className="space-y-2">
                      <Label className="text-xs text-muted-foreground">API Key hiện tại</Label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <Input
                            type={showApiKey["sepay"] ? "text" : "password"}
                            value={settings.sepay_api_key_display || ""}
                            readOnly
                            placeholder="Chưa có API Key — Nhấn 'Tạo API Key' bên dưới"
                            className="font-mono text-xs pr-10 bg-muted/30"
                          />
                          <button
                            type="button"
                            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                            onClick={() => setShowApiKey(prev => ({ ...prev, sepay: !prev.sepay }))}
                          >
                            {showApiKey["sepay"] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 shrink-0"
                          disabled={!settings.sepay_api_key_display}
                          onClick={() => {
                            if (settings.sepay_api_key_display) {
                              copyToClipboard(settings.sepay_api_key_display);
                            }
                          }}
                        >
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </Button>
                      </div>
                    </div>

                    {/* Generate + Save buttons */}
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        className="gap-2"
                        onClick={() => {
                          const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
                          let key = "spk_";
                          for (let i = 0; i < 40; i++) key += chars.charAt(Math.floor(Math.random() * chars.length));
                          setSettings({ ...settings, sepay_api_key_display: key });
                          toast({ title: "🔑 Đã tạo API Key mới", description: "Nhấn 'Lưu API Key' để xác nhận, sau đó Copy và dán vào SePay." });
                        }}
                      >
                        <RefreshCw className="h-4 w-4" /> Tạo API Key
                      </Button>
                      <Button
                        className="gap-2"
                        onClick={async () => {
                          const key = settings.sepay_api_key_display?.trim();
                          if (!key) {
                            toast({ title: "Lỗi", description: "Vui lòng tạo API Key trước", variant: "destructive" });
                            return;
                          }
                          await saveSetting("sepay_api_key_display", key);
                          toast({ title: "✅ Đã lưu API Key!", description: "Hãy copy key này và dán vào mục Webhook trên SePay." });
                        }}
                      >
                        <Save className="h-4 w-4" /> Lưu API Key
                      </Button>
                    </div>

                    {/* Instructions */}
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 space-y-2">
                      <p className="text-xs text-primary font-medium">📋 Hướng dẫn sử dụng:</p>
                      <ol className="list-decimal ml-4 space-y-1.5 text-xs text-muted-foreground">
                        <li>Nhấn <strong>"Tạo API Key"</strong> để sinh key ngẫu nhiên</li>
                        <li>Nhấn <strong>"Lưu API Key"</strong> để lưu vào hệ thống</li>
                        <li>Nhấn <strong>"Copy"</strong> để sao chép API Key</li>
                        <li>Đăng nhập <a href="https://my.sepay.vn" target="_blank" rel="noopener noreferrer" className="text-primary underline">my.sepay.vn</a> → vào <strong>Webhook</strong> → dán API Key vào mục <strong>"Kiểu chứng thực: API Key"</strong></li>
                        <li>Đảm bảo <strong>Webhook URL</strong> ở trên cũng được dán vào SePay</li>
                      </ol>
                    </div>

                    <div className="p-3 rounded-lg border bg-muted/30">
                      <div className="flex items-start gap-2">
                        <Shield className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                        <div>
                          <p className="text-xs font-medium">Bảo mật</p>
                          <p className="text-[11px] text-muted-foreground">API Key này dùng để xác thực request từ SePay Webhook. Key trên hệ thống phải <strong>khớp chính xác</strong> với key được cấu hình trên SePay.</p>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== API PROVIDERS ===== */}
            {activeTab === "providers" && (
              <div className="space-y-4">
                {/* Provider Overview Dashboard */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent">
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Server className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="text-lg font-bold">{providers.length}</p>
                          <p className="text-[10px] text-muted-foreground">Nhà cung cấp</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-green-500/10 flex items-center justify-center">
                          <CheckCircle className="h-4 w-4 text-green-500" />
                        </div>
                        <div>
                          <p className="text-lg font-bold text-green-600">{providers.filter(p => p.is_active).length}</p>
                          <p className="text-[10px] text-muted-foreground">Đang hoạt động</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-amber-500/10 flex items-center justify-center">
                          <Wallet className="h-4 w-4 text-amber-500" />
                        </div>
                        <div>
                          <p className="text-lg font-bold">
                            {Object.values(providerBalances).filter(b => !b.loading && !b.error && b.balance).length}/{providers.length}
                          </p>
                          <p className="text-[10px] text-muted-foreground">Đã kiểm tra</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-3">
                      <div className="flex items-center gap-2">
                        <div className="h-8 w-8 rounded-lg bg-destructive/10 flex items-center justify-center">
                          <AlertTriangle className="h-4 w-4 text-destructive" />
                        </div>
                        <div>
                          <p className="text-lg font-bold text-destructive">
                            {Object.values(providerBalances).filter(b => b.error).length}
                          </p>
                          <p className="text-[10px] text-muted-foreground">Lỗi kết nối</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-muted-foreground">Quản lý nhà cung cấp dịch vụ SMM</p>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={checkAllBalances} disabled={syncing} className="gap-1.5">
                      <Wallet className="h-3.5 w-3.5" /> Kiểm tra tất cả
                    </Button>
                    <Button variant="outline" size="sm" onClick={batchCheckStatus} disabled={syncing} className="gap-1.5">
                      <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} /> Cập nhật trạng thái
                    </Button>
                    <Button size="sm" onClick={() => openProviderDialog()} className="gap-1.5">
                      <Plus className="h-3.5 w-3.5" /> Thêm NCC
                    </Button>
                  </div>
                </div>

                {providers.length === 0 ? (
                  <Card>
                    <CardContent className="py-12 text-center text-muted-foreground">
                      <Server className="h-10 w-10 mx-auto mb-3 opacity-30" />
                      <p className="font-medium">Chưa có nhà cung cấp</p>
                      <p className="text-xs mt-1">Nhấn "Thêm NCC" để thêm provider API mới</p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="space-y-3">
                    {providers.map((p) => {
                      const bal = providerBalances[p.id];
                      return (
                        <Card key={p.id} className={cn("transition-all hover:shadow-md", !p.is_active && "opacity-60")}>
                          <CardContent className="py-4 space-y-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div className={cn(
                                  "h-12 w-12 rounded-xl flex items-center justify-center shrink-0 relative",
                                  p.is_active ? "bg-primary/10" : "bg-muted"
                                )}>
                                  <Server className={cn("h-5 w-5", p.is_active ? "text-primary" : "text-muted-foreground")} />
                                  {p.is_active && (
                                    <span className="absolute -top-1 -right-1 h-3 w-3 rounded-full bg-green-500 border-2 border-background" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <p className="font-bold text-sm">{p.name}</p>
                                    <Badge variant={p.is_active ? "default" : "secondary"} className="text-[10px] h-5">
                                      {p.is_active ? "Hoạt động" : "Tắt"}
                                    </Badge>
                                    <Badge variant="outline" className="text-[10px] h-5 font-mono">
                                      {p.api_type?.toUpperCase() || "SMMPANEL2"}
                                    </Badge>
                                  </div>
                                  <p className="text-[11px] text-muted-foreground font-mono truncate">{p.api_url}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3 shrink-0">
                                {/* Markup badges */}
                                <div className="hidden md:flex items-center gap-2">
                                  {[
                                    { label: "Lẻ", value: p.markup_retail || p.markup_percent, color: "text-primary" },
                                    { label: "CTV", value: p.markup_collaborator, color: "text-amber-600" },
                                    { label: "ĐL", value: p.markup_agent, color: "text-emerald-600" },
                                    { label: "NPP", value: p.markup_distributor, color: "text-purple-600" },
                                  ].filter(m => m.value > 0).map(m => (
                                    <div key={m.label} className="text-center">
                                      <p className={cn("text-xs font-bold", m.color)}>{m.value}%</p>
                                      <p className="text-[8px] text-muted-foreground">{m.label}</p>
                                    </div>
                                  ))}
                                </div>
                                <div className="hidden sm:block text-right">
                                  <p className="text-xs font-medium">{p.currency_rate || 1}x</p>
                                  <p className="text-[10px] text-muted-foreground">Tỷ giá</p>
                                </div>
                                <Separator orientation="vertical" className="h-8 hidden sm:block" />
                                <div className="flex gap-1">
                                  <Tooltip><TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => checkProviderBalance(p.id)} disabled={bal?.loading}>
                                      <Wallet className={cn("h-3.5 w-3.5", bal?.loading && "animate-pulse")} />
                                    </Button>
                                  </TooltipTrigger><TooltipContent>Kiểm tra số dư</TooltipContent></Tooltip>
                                  <Tooltip><TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openPriceCompare(p)}>
                                      <BarChart3 className="h-3.5 w-3.5" />
                                    </Button>
                                  </TooltipTrigger><TooltipContent>So sánh giá</TooltipContent></Tooltip>
                                  <Tooltip><TooltipTrigger asChild>
                                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => syncProvider(p.id, p.name)} disabled={syncing}>
                                      <Download className="h-3.5 w-3.5" />
                                    </Button>
                                  </TooltipTrigger><TooltipContent>Đồng bộ dịch vụ</TooltipContent></Tooltip>
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openProviderDialog(p)}><Edit className="h-3.5 w-3.5" /></Button>
                                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => deleteProvider(p.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                                </div>
                              </div>
                            </div>

                            {/* Sync config badges */}
                            <div className="flex flex-wrap gap-1.5">
                              <Badge variant={p.auto_sync_services ? "default" : "secondary"} className="text-[9px] h-5 gap-1">
                                {p.auto_sync_services ? "✅" : "❌"} Đồng bộ DV
                              </Badge>
                              <Badge variant={p.auto_sync_prices ? "default" : "secondary"} className="text-[9px] h-5 gap-1">
                                {p.auto_sync_prices ? "✅" : "❌"} Đồng bộ giá
                              </Badge>
                              <Badge variant={p.auto_sync_names ? "default" : "secondary"} className="text-[9px] h-5 gap-1">
                                {p.auto_sync_names ? "✅" : "❌"} Đồng bộ tên
                              </Badge>
                              <Badge variant={p.filter_html ? "default" : "secondary"} className="text-[9px] h-5 gap-1">
                                {p.filter_html ? "🛡️" : "⚠️"} Lọc HTML
                              </Badge>
                              <Badge variant="outline" className="text-[9px] h-5">
                                📋 Max {p.order_sync_limit || 100} đơn/lần
                              </Badge>
                            </div>

                            {/* Balance info row */}
                            {bal && !bal.loading && (
                              <div className={cn("flex flex-wrap items-center gap-3 p-3 rounded-lg border text-xs", bal.error ? "bg-destructive/5 border-destructive/20" : "bg-primary/5 border-primary/20")}>
                                {bal.error ? (
                                  <div className="flex items-center gap-2 text-destructive">
                                    <AlertTriangle className="h-3.5 w-3.5" />
                                    <span>{bal.error}</span>
                                  </div>
                                ) : (
                                  <>
                                    <div className="flex items-center gap-1.5">
                                      <Wallet className="h-3.5 w-3.5 text-primary" />
                                      <span className="text-muted-foreground">Số dư:</span>
                                      <span className="font-bold text-primary">{Number(bal.balance).toLocaleString()} {bal.currency}</span>
                                    </div>
                                    <Separator orientation="vertical" className="h-4" />
                                    <div className="flex items-center gap-1.5">
                                      <Database className="h-3.5 w-3.5 text-muted-foreground" />
                                      <span className="text-muted-foreground">Dịch vụ API:</span>
                                      <span className="font-bold">{bal.services_count}</span>
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                            {bal?.loading && (
                              <div className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30 text-xs text-muted-foreground animate-pulse">
                                <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Đang kiểm tra...
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                )}

                {syncResult && (
                  <Card className="border-primary/30 bg-primary/5">
                    <CardContent className="py-4">
                      <div className="flex items-center gap-2 mb-3">
                        <CheckCircle className="h-5 w-5 text-primary" />
                        <p className="font-bold text-sm">Kết quả đồng bộ</p>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                          { label: "Tổng", value: syncResult.total },
                          { label: "Mới", value: syncResult.imported },
                          { label: "Cập nhật", value: syncResult.updated },
                          { label: "Danh mục", value: syncResult.categories },
                        ].map((s) => (
                          <div key={s.label} className="text-center p-2 rounded-lg bg-background border">
                            <p className="text-lg font-bold">{s.value}</p>
                            <p className="text-[10px] text-muted-foreground">{s.label}</p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Auto Sync Settings */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Clock className="h-4 w-4 text-primary" /> Đồng bộ tự động theo lịch
                    </CardTitle>
                    <CardDescription>Hệ thống tự động cập nhật giá và trạng thái server từ nhà cung cấp</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Master toggle */}
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                      <div>
                        <p className="text-sm font-medium">Bật đồng bộ tự động</p>
                        <p className="text-[10px] text-muted-foreground">Tự động chạy theo lịch (cron job)</p>
                      </div>
                      <Switch
                        checked={settings.auto_sync_enabled === "true"}
                        onCheckedChange={(v) => { saveSetting("auto_sync_enabled", v ? "true" : "false"); }}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {/* Price sync toggle */}
                      <div className="flex items-center justify-between p-3 rounded-lg border">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="h-4 w-4 text-primary" />
                          <div>
                            <p className="text-xs font-medium">Đồng bộ giá</p>
                            <p className="text-[10px] text-muted-foreground">Cập nhật giá từ NCC</p>
                          </div>
                        </div>
                        <Switch
                          checked={settings.auto_sync_prices !== "false"}
                          onCheckedChange={(v) => { saveSetting("auto_sync_prices", v ? "true" : "false"); }}
                        />
                      </div>

                      {/* Status sync toggle */}
                      <div className="flex items-center justify-between p-3 rounded-lg border">
                        <div className="flex items-center gap-2">
                          <Radio className="h-4 w-4 text-primary" />
                          <div>
                            <p className="text-xs font-medium">Đồng bộ trạng thái</p>
                            <p className="text-[10px] text-muted-foreground">Cập nhật server status</p>
                          </div>
                        </div>
                        <Switch
                          checked={settings.auto_sync_status !== "false"}
                          onCheckedChange={(v) => { saveSetting("auto_sync_status", v ? "true" : "false"); }}
                        />
                      </div>
                    </div>

                    {/* Cron URL for external scheduler */}
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">URL Cron Job (dùng cho cron-job.org hoặc tương tự)</Label>
                      <div className="flex gap-2">
                        <Input
                          readOnly
                          value={`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/auto-sync`}
                          className="text-xs font-mono"
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          className="shrink-0"
                          onClick={() => copyToClipboard(`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/auto-sync`)}
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <p className="text-[10px] text-muted-foreground">
                        Thiết lập cron job gọi POST đến URL này theo lịch (ví dụ: mỗi 6 giờ, mỗi ngày). Không cần header Authorization.
                      </p>
                    </div>

                    {/* Manual trigger */}
                    <div className="flex items-center gap-3">
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        disabled={syncing}
                        onClick={async () => {
                          setSyncing(true);
                          try {
                              const result = await invokeAdminFunction("auto-sync", { source: "admin_manual" });
                            if (result.success) {
                              toast({ title: "✅ Đồng bộ tự động hoàn tất!", description: `Giá: ${result.total_prices_updated} | Trạng thái: ${result.total_status_updated} | Lỗi: ${result.total_errors}` });
                              fetchSettings();
                            } else if (result.skipped) {
                              toast({ title: "⏭️ Bỏ qua", description: result.reason });
                            } else {
                              toast({ title: "Lỗi", description: result.error, variant: "destructive" });
                            }
                          } catch {
                            toast({ title: "Lỗi kết nối", variant: "destructive" });
                          }
                          setSyncing(false);
                        }}
                      >
                        <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} />
                        Chạy thủ công ngay
                      </Button>
                    </div>

                    {/* Last sync info */}
                    {settings.auto_sync_last_run && (
                      <div className="p-3 rounded-lg border bg-muted/30 text-xs space-y-1">
                        <div className="flex items-center gap-2">
                          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                          <span className="text-muted-foreground">Lần chạy cuối:</span>
                          <span className="font-medium">{new Date(settings.auto_sync_last_run).toLocaleString("vi-VN")}</span>
                        </div>
                        {settings.auto_sync_last_result && (() => {
                          try {
                            const r = JSON.parse(settings.auto_sync_last_result);
                            return (
                              <div className="flex gap-3 mt-1">
                                <span>Giá: <strong>{r.prices}</strong></span>
                                <span>Trạng thái: <strong>{r.status}</strong></span>
                                <span>Lỗi: <strong>{r.errors}</strong></span>
                                <span>NCC: <strong>{r.providers}</strong></span>
                              </div>
                            );
                          } catch { return null; }
                        })()}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== APPEARANCE / GIAO DIỆN ===== */}
            {activeTab === "appearance" && (
              <div className="space-y-4">
                {/* Logo & Favicon */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary" /> Logo & Favicon
                    </CardTitle>
                    <CardDescription>Cấu hình giao diện cần tối đa 30s để cài đặt có hiệu lực</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2">Logo website {settings.logo_url && <img src={settings.logo_url} alt="Preview" className="h-6 w-auto inline-block" onError={(e) => (e.currentTarget.style.display = "none")} />}</Label>
                        <Input value={settings.logo_url || ""} onChange={(e) => setSettings({ ...settings, logo_url: e.target.value })} placeholder="https://example.com/logo.png" />
                      </div>
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2">Favicon website {settings.favicon_url && <img src={settings.favicon_url} alt="Preview" className="h-5 w-5 inline-block" onError={(e) => (e.currentTarget.style.display = "none")} />}</Label>
                        <Input value={settings.favicon_url || ""} onChange={(e) => setSettings({ ...settings, favicon_url: e.target.value })} placeholder="https://example.com/favicon.ico" />
                      </div>
                    </div>
                    <Separator />
                    <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                      <div>
                        <Label className="text-sm font-medium">Hiển thị ở góc trên bên trái</Label>
                        <p className="text-[10px] text-muted-foreground">Chọn hiển thị Logo hoặc tên miền</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                          <input type="radio" name="header_display" checked={settings.header_display_mode !== "logo"} onChange={() => { setSettings({ ...settings, header_display_mode: "domain" }); saveSetting("header_display_mode", "domain"); }} className="accent-primary" />
                          Tên miền
                        </label>
                        <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                          <input type="radio" name="header_display" checked={settings.header_display_mode === "logo"} onChange={() => { setSettings({ ...settings, header_display_mode: "logo" }); saveSetting("header_display_mode", "logo"); }} className="accent-primary" />
                          Logo
                        </label>
                      </div>
                    </div>
                    <Button onClick={() => saveMultipleSettings(["logo_url", "favicon_url", "header_display_mode"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu Logo & Favicon
                    </Button>
                  </CardContent>
                </Card>

                {/* Background Images & Colors */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Palette className="h-4 w-4 text-primary" /> Ảnh nền & Màu sắc
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label>Ảnh nền trang đăng ký và đăng nhập</Label>
                      <Input value={settings.auth_bg_url || ""} onChange={(e) => setSettings({ ...settings, auth_bg_url: e.target.value })} placeholder="https://example.com/auth-bg.jpg" />
                      <p className="text-[10px] text-muted-foreground">Hiện tại chỉ áp dụng ảnh nền bên trên cho giao diện đăng ký / đăng nhập</p>
                    </div>
                    <div className="space-y-2">
                      <Label>Ảnh nền Icon admin (Mục tin tức trang chủ)</Label>
                      <Input value={settings.admin_icon_bg_url || ""} onChange={(e) => setSettings({ ...settings, admin_icon_bg_url: e.target.value })} placeholder="https://example.com/admin-icon-bg.jpg" />
                    </div>
                    <div className="space-y-2">
                      <Label>Màu nền thanh công cụ + nền tiêu đề khung</Label>
                      <div className="flex gap-3 items-center">
                        <input
                          type="color"
                          value={settings.toolbar_color || "#6366f1"}
                          onChange={(e) => setSettings({ ...settings, toolbar_color: e.target.value })}
                          className="h-10 w-14 rounded-lg border border-input cursor-pointer"
                        />
                        <Input value={settings.toolbar_color || ""} onChange={(e) => setSettings({ ...settings, toolbar_color: e.target.value })} placeholder="#6366f1" className="flex-1" />
                      </div>
                    </div>
                    <Separator />
                    {/* Accent Color - Primary brand color */}
                    <div className="space-y-3">
                      <div>
                        <Label className="text-sm font-semibold">🎨 Màu chủ đạo trang chủ (Accent Color)</Label>
                        <p className="text-[10px] text-muted-foreground mt-0.5">Màu chủ đạo áp dụng cho hero, nút bấm, gradient và các hiệu ứng trang chủ</p>
                      </div>
                      <div className="flex gap-3 items-center">
                        <input
                          type="color"
                          value={settings.accent_color || "#3b82f6"}
                          onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })}
                          className="h-12 w-16 rounded-xl border border-input cursor-pointer shadow-sm"
                        />
                        <Input value={settings.accent_color || ""} onChange={(e) => setSettings({ ...settings, accent_color: e.target.value })} placeholder="#3b82f6" className="flex-1" />
                      </div>
                      {/* Preview swatches */}
                      <div className="grid grid-cols-6 gap-2">
                        {["#3b82f6", "#8b5cf6", "#ec4899", "#f97316", "#10b981", "#ef4444"].map((c) => (
                          <button
                            key={c}
                            className={cn("h-8 rounded-lg border-2 transition-all hover:scale-105", settings.accent_color === c ? "border-foreground shadow-md scale-105" : "border-transparent")}
                            style={{ backgroundColor: c }}
                            onClick={() => setSettings({ ...settings, accent_color: c })}
                          />
                        ))}
                      </div>
                      {settings.accent_color && (
                        <div className="flex items-center gap-2 p-3 rounded-xl border" style={{ borderColor: `${settings.accent_color}40`, backgroundColor: `${settings.accent_color}08` }}>
                          <div className="h-8 w-8 rounded-lg shrink-0" style={{ backgroundColor: settings.accent_color }} />
                          <div className="flex-1">
                            <p className="text-xs font-medium">Xem trước màu chủ đạo</p>
                            <p className="text-[10px] text-muted-foreground">{settings.accent_color}</p>
                          </div>
                          <div className="h-7 px-3 rounded-md text-[11px] font-medium text-white flex items-center" style={{ backgroundColor: settings.accent_color }}>Nút mẫu</div>
                        </div>
                      )}
                    </div>
                    <Separator />
                    {/* Accent Color 2 - Secondary */}
                    <div className="space-y-3">
                      <div>
                        <Label className="text-sm font-semibold">🌈 Màu gradient phụ</Label>
                        <p className="text-[10px] text-muted-foreground mt-0.5">Kết hợp với màu chủ đạo tạo gradient đẹp mắt cho hero section</p>
                      </div>
                      <div className="flex gap-3 items-center">
                        <input
                          type="color"
                          value={settings.accent_color_2 || "#8b5cf6"}
                          onChange={(e) => setSettings({ ...settings, accent_color_2: e.target.value })}
                          className="h-12 w-16 rounded-xl border border-input cursor-pointer shadow-sm"
                        />
                        <Input value={settings.accent_color_2 || ""} onChange={(e) => setSettings({ ...settings, accent_color_2: e.target.value })} placeholder="#8b5cf6" className="flex-1" />
                      </div>
                      {settings.accent_color && settings.accent_color_2 && (
                        <div className="h-10 rounded-xl shadow-inner" style={{ background: `linear-gradient(135deg, ${settings.accent_color}, ${settings.accent_color_2})` }} />
                      )}
                    </div>
                    <Button onClick={() => saveMultipleSettings(["auth_bg_url", "admin_icon_bg_url", "toolbar_color", "accent_color", "accent_color_2"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu ảnh nền & màu sắc
                    </Button>
                  </CardContent>
                </Card>

                {/* Menu Color */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <LayoutGrid className="h-4 w-4 text-primary" /> Màu menu
                    </CardTitle>
                    <CardDescription>Chọn chế độ màu menu sidebar, sau đó ấn "Lưu màu menu"</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { value: "default", label: "Mặc định", color: "bg-background border-2 border-border" },
                        { value: "light", label: "Sáng", color: "bg-white border-2 border-border" },
                        { value: "dark", label: "Tối", color: "bg-slate-900 border-2 border-slate-700" },
                        { value: "custom", label: "Tuỳ chỉnh", color: "border-2 border-dashed border-primary" },
                      ].map((opt) => (
                        <label key={opt.value} className={cn(
                          "flex flex-col items-center gap-2 p-3 rounded-xl cursor-pointer transition-all border-2",
                          settings.menu_color_mode === opt.value ? "border-primary bg-primary/5 shadow-sm" : "border-transparent hover:border-muted"
                        )}>
                          <div className={cn("h-8 w-full rounded-lg", opt.color)}
                            style={opt.value === "custom" && settings.menu_custom_color ? { backgroundColor: settings.menu_custom_color } : undefined}
                          />
                          <div className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name="menu_color"
                              checked={(settings.menu_color_mode || "default") === opt.value}
                              onChange={() => setSettings({ ...settings, menu_color_mode: opt.value })}
                              className="accent-primary"
                            />
                            <span className="text-xs font-medium">{opt.label}</span>
                          </div>
                        </label>
                      ))}
                    </div>
                    {settings.menu_color_mode === "custom" && (
                      <div className="space-y-3">
                        <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                          <Label className="text-sm shrink-0 w-24">Nền menu:</Label>
                          <input type="color" value={settings.menu_custom_color || "#3d3456"}
                            onChange={(e) => setSettings({ ...settings, menu_custom_color: e.target.value })}
                            className="h-10 w-14 rounded-lg border border-input cursor-pointer" />
                          <Input value={settings.menu_custom_color || ""} onChange={(e) => setSettings({ ...settings, menu_custom_color: e.target.value })} placeholder="#3d3456" className="flex-1" />
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                          <Label className="text-sm shrink-0 w-24">Màu chữ:</Label>
                          <input type="color" value={settings.menu_text_color || "#e2e0ea"}
                            onChange={(e) => setSettings({ ...settings, menu_text_color: e.target.value })}
                            className="h-10 w-14 rounded-lg border border-input cursor-pointer" />
                          <Input value={settings.menu_text_color || ""} onChange={(e) => setSettings({ ...settings, menu_text_color: e.target.value })} placeholder="#e2e0ea" className="flex-1" />
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                          <Label className="text-sm shrink-0 w-24">Thanh active:</Label>
                          <input type="color" value={settings.menu_active_bar_color || "#ff6b35"}
                            onChange={(e) => setSettings({ ...settings, menu_active_bar_color: e.target.value })}
                            className="h-10 w-14 rounded-lg border border-input cursor-pointer" />
                          <Input value={settings.menu_active_bar_color || ""} onChange={(e) => setSettings({ ...settings, menu_active_bar_color: e.target.value })} placeholder="#ff6b35" className="flex-1" />
                        </div>
                        <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                          <Label className="text-sm shrink-0 w-24">Nền active:</Label>
                          <input type="color" value={settings.menu_active_bg || "#5a4d73"}
                            onChange={(e) => setSettings({ ...settings, menu_active_bg: e.target.value })}
                            className="h-10 w-14 rounded-lg border border-input cursor-pointer" />
                          <Input value={settings.menu_active_bg || ""} onChange={(e) => setSettings({ ...settings, menu_active_bg: e.target.value })} placeholder="#5a4d73" className="flex-1" />
                        </div>
                      </div>
                    )}

                    {/* Preview */}
                    {settings.menu_color_mode === "custom" && (
                      <div className="rounded-xl overflow-hidden border" style={{ backgroundColor: settings.menu_custom_color || "#3d3456", color: settings.menu_text_color || "#e2e0ea" }}>
                        <div className="px-4 py-2.5 text-xs font-bold opacity-50">Xem trước</div>
                        <div className="px-5 py-3 text-sm font-bold" style={{ backgroundColor: settings.menu_active_bg || "#5a4d73", borderRight: `3px solid ${settings.menu_active_bar_color || "#ff6b35"}` }}>
                          • Trang chủ
                        </div>
                        <div className="px-5 py-3 text-sm opacity-80">• Thông tin tài khoản</div>
                        <div className="px-5 py-3 text-sm opacity-80">• Nạp Tiền 🏦</div>
                      </div>
                    )}

                    <Button onClick={() => saveMultipleSettings(["menu_color_mode", "menu_custom_color", "menu_text_color", "menu_active_bar_color", "menu_active_bg"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu màu menu
                    </Button>
                  </CardContent>
                </Card>

                {/* 30s notice */}
                <div className="p-3 rounded-lg bg-primary/10 border border-primary/30 flex items-center gap-2">
                  <Clock className="h-4 w-4 text-primary shrink-0" />
                  <p className="text-xs text-primary font-medium">Cấu hình giao diện cần tối đa 30s để cài đặt có hiệu lực!</p>
                </div>

                {/* Font Family */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <FileText className="h-4 w-4 text-primary" /> Font chữ (Font Family)
                    </CardTitle>
                    <CardDescription>Chọn font chữ hiển thị trên toàn bộ website</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {[
                        { value: "", label: "Mặc định (System)", preview: "system-ui, sans-serif" },
                        { value: "Inter", label: "Inter", preview: "'Inter', sans-serif" },
                        { value: "Be Vietnam Pro", label: "Be Vietnam Pro", preview: "'Be Vietnam Pro', sans-serif" },
                        { value: "Nunito", label: "Nunito", preview: "'Nunito', sans-serif" },
                        { value: "Roboto", label: "Roboto", preview: "'Roboto', sans-serif" },
                        { value: "Montserrat", label: "Montserrat", preview: "'Montserrat', sans-serif" },
                        { value: "Quicksand", label: "Quicksand", preview: "'Quicksand', sans-serif" },
                        { value: "Lexend", label: "Lexend", preview: "'Lexend', sans-serif" },
                        { value: "Space Grotesk", label: "Space Grotesk", preview: "'Space Grotesk', sans-serif" },
                      ].map((font) => (
                        <label
                          key={font.value}
                          className={cn(
                            "flex flex-col items-center gap-2 p-3 rounded-xl cursor-pointer transition-all border-2",
                            (settings.font_family || "") === font.value
                              ? "border-primary bg-primary/5 shadow-sm"
                              : "border-transparent hover:border-muted"
                          )}
                        >
                          <span
                            className="text-lg font-semibold"
                            style={{ fontFamily: font.preview }}
                          >
                            Aa
                          </span>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name="font_family"
                              checked={(settings.font_family || "") === font.value}
                              onChange={() => setSettings({ ...settings, font_family: font.value })}
                              className="accent-primary"
                            />
                            <span className="text-xs font-medium">{font.label}</span>
                          </div>
                        </label>
                      ))}
                    </div>

                    {/* Custom font input */}
                    <div className="space-y-2">
                      <Label className="text-xs">Hoặc nhập tên font Google Fonts tuỳ chỉnh</Label>
                      <div className="flex gap-2">
                        <Input
                          value={settings.font_family_custom || ""}
                          onChange={(e) => setSettings({ ...settings, font_family_custom: e.target.value })}
                          placeholder="Ví dụ: Barlow, Josefin Sans..."
                          className="flex-1"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            if (settings.font_family_custom) {
                              setSettings({ ...settings, font_family: settings.font_family_custom });
                            }
                          }}
                        >
                          Áp dụng
                        </Button>
                      </div>
                      <p className="text-[10px] text-muted-foreground">Font sẽ được tự động tải từ Google Fonts. Đảm bảo tên font chính xác.</p>
                    </div>

                    {/* Preview */}
                    {settings.font_family && (
                      <div className="p-4 rounded-xl border bg-muted/30 space-y-2">
                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider font-semibold">Xem trước</p>
                        <p className="text-base font-bold" style={{ fontFamily: `'${settings.font_family}', system-ui, sans-serif` }}>
                          Dịch vụ Social Marketing hàng đầu Việt Nam
                        </p>
                        <p className="text-sm" style={{ fontFamily: `'${settings.font_family}', system-ui, sans-serif` }}>
                          Hệ thống cung cấp dịch vụ tăng tương tác mạng xã hội uy tín, tốc độ nhanh, giá rẻ nhất thị trường. ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789
                        </p>
                      </div>
                    )}

                    <Button onClick={() => saveMultipleSettings(["font_family", "font_family_custom"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu font chữ
                    </Button>
                  </CardContent>
                </Card>

                {/* Seasonal Themes */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Palette className="h-4 w-4 text-primary" /> Giao diện theo mùa
                    </CardTitle>
                    <CardDescription>Bật hiệu ứng đặc biệt cho website</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {[
                      { key: "theme_snow", label: "Giao diện Tuyết", desc: "Hiệu ứng tuyết rơi trên toàn trang", emoji: "❄️" },
                      { key: "theme_tet", label: "Giao diện Tết", desc: "Hoa mai, pháo bông, khung Tết", emoji: "🧧" },
                      { key: "theme_noel", label: "Giao diện Noel", desc: "Ông già Noel, tuần lộc, cây thông", emoji: "🎄" },
                    ].map((theme) => (
                      <div key={theme.key} className="flex items-center justify-between p-3.5 rounded-lg border hover:bg-muted/30 transition-colors">
                        <div className="flex items-center gap-3">
                          <span className="text-xl">{theme.emoji}</span>
                          <div>
                            <p className="text-sm font-medium">{theme.label}</p>
                            <p className="text-[11px] text-muted-foreground">{theme.desc}</p>
                          </div>
                        </div>
                        <Switch checked={settings[theme.key] === "true"} onCheckedChange={async (v) => { await saveSetting(theme.key, v ? "true" : "false"); }} />
                      </div>
                    ))}
                    <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30">
                      <p className="text-xs text-amber-600 dark:text-amber-400 font-medium">⚠️ Lưu ý: Không bật đồng thời giao diện Tuyết và Tết</p>
                    </div>
                  </CardContent>
                </Card>

                {/* Maintenance / Trial Mode */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Shield className="h-4 w-4 text-primary" /> Chế độ website
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center justify-between p-3.5 rounded-lg border hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-xl">👁️</span>
                        <div>
                          <p className="text-sm font-medium">Cho phép xem thử website</p>
                          <p className="text-[11px] text-muted-foreground">Người dùng có thể xem trang chủ mà không cần đăng nhập</p>
                        </div>
                      </div>
                      <Switch checked={settings.allow_preview !== "false"} onCheckedChange={async (v) => { await saveSetting("allow_preview", v ? "true" : "false"); }} />
                    </div>
                    <div className="flex items-center justify-between p-3.5 rounded-lg border hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-xl">🔧</span>
                        <div>
                          <p className="text-sm font-medium">Chế độ bảo trì</p>
                          <p className="text-[11px] text-muted-foreground">Tạm dừng truy cập website, chỉ admin có thể vào</p>
                        </div>
                      </div>
                      <Switch checked={settings.maintenance_mode === "true"} onCheckedChange={async (v) => { await saveSetting("maintenance_mode", v ? "true" : "false"); }} />
                    </div>
                    {settings.maintenance_mode === "true" && (
                      <div className="space-y-2">
                        <Label>Thông báo bảo trì</Label>
                        <Textarea value={settings.maintenance_message || ""} onChange={(e) => setSettings({ ...settings, maintenance_message: e.target.value })} placeholder="Website đang bảo trì, vui lòng quay lại sau..." rows={2} />
                        <Button size="sm" onClick={() => saveSetting("maintenance_message", settings.maintenance_message || "")} className="gap-1.5">
                          <Save className="h-3.5 w-3.5" /> Lưu
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== DEPOSIT UI ===== */}
            {activeTab === "deposit_ui" && (
              <div className="space-y-4">
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2"><Wallet className="h-4 w-4 text-primary" /> Ghi chú trang nạp tiền</CardTitle>
                    <CardDescription>Nội dung hiển thị trong trang nạp tiền</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label>Hướng dẫn nạp tiền (khung vàng)</Label>
                      <RichTextEditor value={settings.deposit_guide || ""} onChange={(v) => setSettings({ ...settings, deposit_guide: v })} placeholder="Hướng dẫn nạp tiền..." minHeight="100px" />
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Hỗ trợ nạp tiền (khung tím)</Label>
                        <Input value={settings.deposit_support_text || ""} onChange={(e) => setSettings({ ...settings, deposit_support_text: e.target.value })} placeholder="Hỗ trợ lỗi nạp tiền" />
                      </div>
                      <div className="space-y-2">
                        <Label>Link hỗ trợ</Label>
                        <Input value={settings.deposit_support_link || ""} onChange={(e) => setSettings({ ...settings, deposit_support_link: e.target.value })} placeholder="/tickets hoặc https://t.me/..." />
                      </div>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label>Điều kiện ưu đãi - tiêu đề</Label>
                        <Input value={settings.deposit_promo_title || ""} onChange={(e) => setSettings({ ...settings, deposit_promo_title: e.target.value })} placeholder="Điều kiện & ưu đãi" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Nội dung điều kiện ưu đãi</Label>
                      <RichTextEditor value={settings.deposit_promo_content || ""} onChange={(v) => setSettings({ ...settings, deposit_promo_content: v })} placeholder="Nội dung..." minHeight="80px" />
                    </div>
                    <Button onClick={() => saveMultipleSettings(["deposit_guide", "deposit_support_text", "deposit_support_link", "deposit_promo_title", "deposit_promo_content"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu ghi chú nạp tiền
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2"><LayoutGrid className="h-4 w-4 text-primary" /> Icon menu User</CardTitle>
                    <CardDescription>Thêm emoji hiển thị bên cạnh menu sidebar người dùng</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {[
                        { key: "menu_icon_home", label: "Trang chủ", ph: "🏠" },
                        { key: "menu_icon_deposit", label: "Nạp Tiền", ph: "💰" },
                        { key: "menu_icon_orders", label: "Đơn hàng", ph: "📦" },
                        { key: "menu_icon_support", label: "Hỗ trợ", ph: "🎧" },
                        { key: "menu_icon_account", label: "Tài khoản", ph: "👤" },
                        { key: "menu_icon_api", label: "API Docs", ph: "📡" },
                        { key: "menu_icon_tools", label: "Tiện ích", ph: "🔧" },
                      ].map((item) => (
                        <div key={item.key} className="flex items-center gap-2 p-2 rounded-lg border bg-muted/20">
                          <span className="text-lg w-8 text-center">{settings[item.key] || item.ph}</span>
                          <div className="flex-1 min-w-0">
                            <Label className="text-xs">{item.label}</Label>
                            <Input value={settings[item.key] || ""} onChange={(e) => setSettings({ ...settings, [item.key]: e.target.value })} placeholder={item.ph} className="h-8 text-xs mt-1" />
                          </div>
                        </div>
                      ))}
                    </div>
                    <Button onClick={() => saveMultipleSettings(["menu_icon_home", "menu_icon_deposit", "menu_icon_orders", "menu_icon_support", "menu_icon_account", "menu_icon_api", "menu_icon_tools"])} className="gap-2">
                      <Save className="h-4 w-4" /> Lưu icon menu
                    </Button>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== ACCOUNT SECTIONS ===== */}
            {activeTab === "account_sections" && (
              <Card>
                <CardHeader className="pb-4">
                  <CardTitle className="text-base flex items-center gap-2"><MonitorSmartphone className="h-4 w-4 text-primary" /> Mục hiển thị trang Tài khoản</CardTitle>
                  <CardDescription>Bật/tắt các phần trên trang tài khoản người dùng</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2">
                  {[
                    { key: "account_section_account_info", label: "Thông tin tài khoản", desc: "Form cập nhật họ tên, ảnh, SĐT, Facebook", icon: "👤" },
                    { key: "account_section_change_password", label: "Đổi mật khẩu", desc: "Form thay đổi mật khẩu", icon: "🔑" },
                    { key: "account_section_telegram_config", label: "Chức năng Telegram", desc: "Cấu hình thông báo, OTP, cảnh báo số dư", icon: "📱" },
                    { key: "account_section_email_config", label: "Cấu hình Email", desc: "Bật/tắt thông báo email", icon: "📧" },
                    { key: "account_section_api_key", label: "API Key", desc: "Hiển thị và tạo mới API key", icon: "🔐" },
                  ].map((item) => (
                    <div key={item.key} className="flex items-center justify-between p-3.5 rounded-lg border hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <span className="text-xl">{item.icon}</span>
                        <div>
                          <p className="text-sm font-medium">{item.label}</p>
                          <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                        </div>
                      </div>
                      <Switch checked={settings[item.key] !== "false"} onCheckedChange={async (v) => { await saveSetting(item.key, v ? "true" : "false"); }} />
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* ===== KẾT NỐI: SMTP + Telegram Bot (CMSNT-style) ===== */}
            {activeTab === "connections" && (
              <div className="space-y-6">
                {/* ---------- SMTP ---------- */}
                <Card className="overflow-hidden">
                  <div className="bg-gradient-to-r from-purple-600 to-blue-600 px-5 py-3 flex items-center gap-2 text-white">
                    <Send className="h-4 w-4" />
                    <h3 className="font-semibold text-sm">Cấu Hình SMTP</h3>
                  </div>
                  <CardContent className="space-y-4 pt-5">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2 sm:col-span-2">
                        <Label className="text-xs flex items-center gap-1.5"><Eye className="h-3.5 w-3.5 text-emerald-500" /> Trạng thái SMTP</Label>
                        <select
                          className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                          value={settings.smtp_enabled === "true" ? "true" : "false"}
                          onChange={(e) => setSettings({ ...settings, smtp_enabled: e.target.value })}
                        >
                          <option value="false">Tắt</option>
                          <option value="true">Bật</option>
                        </select>
                      </div>
                      <div className="space-y-2 sm:col-span-2">
                        <Label className="text-xs flex items-center gap-1.5"><Server className="h-3.5 w-3.5 text-blue-500" /> SMTP Host</Label>
                        <Input
                          placeholder="smtp.gmail.com"
                          value={settings.smtp_host || ""}
                          onChange={(e) => setSettings({ ...settings, smtp_host: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs flex items-center gap-1.5"><Shield className="h-3.5 w-3.5 text-amber-500" /> Mã hóa</Label>
                        <select
                          className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                          value={settings.smtp_encryption || "tls"}
                          onChange={(e) => setSettings({ ...settings, smtp_encryption: e.target.value })}
                        >
                          <option value="tls">TLS</option>
                          <option value="ssl">SSL</option>
                          <option value="none">Không</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs flex items-center gap-1.5"><Plug className="h-3.5 w-3.5 text-cyan-500" /> Cổng</Label>
                        <Input
                          type="number"
                          placeholder="587"
                          value={settings.smtp_port || ""}
                          onChange={(e) => setSettings({ ...settings, smtp_port: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2 sm:col-span-2">
                        <Label className="text-xs flex items-center gap-1.5"><MessageSquare className="h-3.5 w-3.5 text-red-500" /> Email SMTP</Label>
                        <Input
                          type="email"
                          placeholder="VD: yourmail@gmail.com"
                          value={settings.smtp_email || ""}
                          onChange={(e) => setSettings({ ...settings, smtp_email: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2 sm:col-span-2">
                        <Label className="text-xs flex items-center gap-1.5"><Key className="h-3.5 w-3.5 text-emerald-500" /> Mật khẩu SMTP</Label>
                        <Input
                          type="password"
                          placeholder="Nhập mật khẩu SMTP / App password"
                          value={settings.smtp_password || ""}
                          onChange={(e) => setSettings({ ...settings, smtp_password: e.target.value })}
                          autoComplete="new-password"
                        />
                        <p className="text-[11px] text-muted-foreground">
                          Hướng dẫn tích hợp SMTP Gmail miễn phí{" "}
                          <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer" className="text-primary underline">tại đây</a>.
                        </p>
                      </div>
                      <div className="space-y-2 sm:col-span-2">
                        <Label className="text-xs">Tên người gửi (From Name)</Label>
                        <Input
                          placeholder="VD: SMM Panel VN"
                          value={settings.smtp_from_name || ""}
                          onChange={(e) => setSettings({ ...settings, smtp_from_name: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t">
                      <Button
                        onClick={() => saveMultipleSettings([
                          "smtp_enabled", "smtp_host", "smtp_port", "smtp_encryption",
                          "smtp_email", "smtp_password", "smtp_from_name",
                        ])}
                        className="gap-1.5"
                      >
                        <Save className="h-4 w-4" /> Lưu cấu hình SMTP
                      </Button>
                      <Button
                        variant="outline"
                        className="gap-1.5"
                        onClick={async () => {
                          // Save first then test
                          await saveMultipleSettings([
                            "smtp_enabled", "smtp_host", "smtp_port", "smtp_encryption",
                            "smtp_email", "smtp_password", "smtp_from_name",
                          ]);
                          const to = window.prompt("Gửi email test tới địa chỉ:", settings.smtp_email || "") || "";
                          if (!to) return;
                          try {
                            const r = await invokeAdminFunction("connection-config", { action: "smtp_test", to });
                            if (r?.ok) toast({ title: "✅ Đã gửi email test", description: `Tới: ${r.sent_to}` });
                            else toast({ title: "Lỗi SMTP", description: r?.error || "Không xác định", variant: "destructive" });
                          } catch (e: any) {
                            toast({ title: "Lỗi", description: e?.message, variant: "destructive" });
                          }
                        }}
                      >
                        <Send className="h-4 w-4" /> Gửi email test
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* ---------- TELEGRAM BOT (CMSNT-style) ---------- */}
                <Card className="overflow-hidden">
                  <div className="bg-gradient-to-r from-cyan-500 to-blue-600 px-5 py-3 flex items-center gap-2 text-white">
                    <Bot className="h-4 w-4" />
                    <h3 className="font-semibold text-sm">Bot Thông Báo Telegram</h3>
                  </div>
                  <CardContent className="space-y-4 pt-5">
                    <div className="space-y-2">
                      <Label className="text-xs flex items-center gap-1.5"><Eye className="h-3.5 w-3.5 text-emerald-500" /> Trạng thái Bot</Label>
                      <select
                        className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                        value={settings.telegram_bot_enabled === "true" ? "true" : "false"}
                        onChange={(e) => setSettings({ ...settings, telegram_bot_enabled: e.target.value })}
                      >
                        <option value="false">Tắt</option>
                        <option value="true">Bật</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs flex items-center gap-1.5"><Key className="h-3.5 w-3.5 text-amber-500" /> Bot Token</Label>
                      <Input
                        type="password"
                        placeholder="123456789:XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
                        value={settings.telegram_bot_token || ""}
                        onChange={(e) => setSettings({ ...settings, telegram_bot_token: e.target.value })}
                        autoComplete="new-password"
                      />
                      <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="text-[12px] text-primary hover:underline inline-flex items-center gap-1">
                        <ExternalLink className="h-3 w-3" /> Xem hướng dẫn tạo bot
                      </a>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className="text-xs flex items-center gap-1.5"><MessageSquare className="h-3.5 w-3.5 text-blue-500" /> Chat ID</Label>
                        <Input
                          placeholder="-100XXXXXXXXXX"
                          value={settings.telegram_bot_chat_id || ""}
                          onChange={(e) => setSettings({ ...settings, telegram_bot_chat_id: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className="text-xs flex items-center gap-1.5"><User className="h-3.5 w-3.5 text-violet-500" /> Bot Username</Label>
                        <Input
                          placeholder="@your_bot_name"
                          value={settings.telegram_bot_username || ""}
                          onChange={(e) => setSettings({ ...settings, telegram_bot_username: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs flex items-center gap-1.5"><Shield className="h-3.5 w-3.5 text-red-500" /> Webhook Secret</Label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Input
                          placeholder="Để trống sẽ tự động tạo khi set webhook"
                          value={settings.telegram_webhook_secret || ""}
                          onChange={(e) => setSettings({ ...settings, telegram_webhook_secret: e.target.value })}
                          className="flex-1"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          className="gap-1.5"
                          onClick={async () => {
                            let secret = (settings.telegram_webhook_secret || "").trim();
                            if (!secret) {
                              secret = Array.from(crypto.getRandomValues(new Uint8Array(24)))
                                .map((b) => b.toString(16).padStart(2, "0")).join("");
                              await saveSetting("telegram_webhook_secret", secret);
                            }
                            // Save token first to ensure backend uses latest
                            await saveMultipleSettings(["telegram_bot_token", "telegram_api_server"]);
                            try {
                              const r = await invokeAdminFunction("connection-config", {
                                action: "telegram_set_webhook",
                                webhook_url: telegramWebhookUrl,
                              });
                              if (r?.ok) toast({ title: "✅ Đã set webhook", description: r.url });
                              else toast({ title: "Lỗi set webhook", description: r?.error || "Không xác định", variant: "destructive" });
                            } catch (e: any) {
                              toast({ title: "Lỗi", description: e?.message, variant: "destructive" });
                            }
                          }}
                        >
                          <Plug className="h-3.5 w-3.5" /> Set Webhook
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5"
                          onClick={() => {
                            const u = settings.telegram_bot_username?.replace(/^@/, "") || "";
                            if (u) window.open(`https://t.me/${u}`, "_blank");
                            else toast({ title: "Chưa có Bot Username", variant: "destructive" });
                          }}
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Mở link
                        </Button>
                      </div>
                      <p className="text-[11px] text-red-500">⚠️ Bảo mật quan trọng — không chia sẻ cho ai</p>
                    </div>
                    <div className="space-y-2">
                      <Label className="text-xs flex items-center gap-1.5"><Globe className="h-3.5 w-3.5 text-blue-500" /> API Server</Label>
                      <select
                        className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
                        value={settings.telegram_api_server || "official"}
                        onChange={(e) => setSettings({ ...settings, telegram_api_server: e.target.value })}
                      >
                        <option value="official">🌐 Official Telegram API</option>
                        <option value="proxy_vn">🇻🇳 Proxy Việt Nam (qua Cloudflare Worker)</option>
                      </select>
                      <p className="text-[11px] text-muted-foreground">Sử dụng proxy nếu Telegram bị chặn tại Việt Nam.</p>
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t">
                      <Button
                        variant="outline"
                        className="gap-1.5"
                        onClick={async () => {
                          await saveMultipleSettings(["telegram_bot_token", "telegram_api_server"]);
                          try {
                            const r = await invokeAdminFunction("connection-config", { action: "telegram_get_me" });
                            if (r?.ok && r.result) toast({ title: `🤖 @${r.result.username}`, description: `ID: ${r.result.id} — ${r.result.first_name}` });
                            else toast({ title: "Bot không hợp lệ", description: r?.error || "", variant: "destructive" });
                          } catch (e: any) { toast({ title: "Lỗi", description: e?.message, variant: "destructive" }); }
                        }}
                      >
                        <Bot className="h-4 w-4" /> Kiểm tra Bot
                      </Button>
                      <Button
                        onClick={() => saveMultipleSettings([
                          "telegram_bot_enabled", "telegram_bot_token", "telegram_bot_chat_id",
                          "telegram_bot_username", "telegram_webhook_secret", "telegram_api_server",
                        ])}
                        className="gap-1.5"
                      >
                        <Save className="h-4 w-4" /> Lưu cấu hình Bot
                      </Button>
                      <Button
                        variant="default"
                        className="gap-1.5 bg-cyan-600 hover:bg-cyan-700"
                        onClick={async () => {
                          await saveMultipleSettings([
                            "telegram_bot_enabled", "telegram_bot_token", "telegram_bot_chat_id",
                            "telegram_bot_username", "telegram_api_server",
                          ]);
                          try {
                            const r = await invokeAdminFunction("connection-config", { action: "telegram_test" });
                            if (r?.ok) toast({ title: "✅ Đã gửi tin nhắn test" });
                            else toast({ title: "Lỗi gửi test", description: r?.error || "", variant: "destructive" });
                          } catch (e: any) { toast({ title: "Lỗi", description: e?.message, variant: "destructive" }); }
                        }}
                      >
                        <Send className="h-4 w-4" /> Gửi test
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== TELEGRAM BOT ===== */}
            {activeTab === "telegram" && (
              <div className="space-y-4">
                {/* Connection Card */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2"><Bot className="h-4 w-4 text-primary" /> Kết nối & Webhook</CardTitle>
                    <CardDescription>Cấu hình kết nối Telegram Bot</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <Label className="text-xs font-medium">Webhook URL</Label>
                      <div className="flex gap-2">
                        <Input value={telegramWebhookUrl} readOnly className="font-mono text-xs bg-muted/30" />
                        <Button variant="outline" size="sm" onClick={() => copyToClipboard(telegramWebhookUrl)} className="shrink-0 gap-1.5">
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </Button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" onClick={async () => {
                        const result = await invokeTelegramBot({ action: "setup_webhook" });
                        if (result.ok) toast({ title: "✅ Webhook đã được cài đặt!" });
                        else toast({ title: "Lỗi", description: JSON.stringify(result), variant: "destructive" });
                      }} className="gap-1.5">
                        <Plug className="h-3.5 w-3.5" /> Cài đặt Webhook
                      </Button>
                      <Button variant="outline" size="sm" onClick={async () => {
                        const result = await invokeTelegramBot({ action: "get_bot_info" });
                        if (result.ok && result.result) toast({ title: `🤖 @${result.result.username}`, description: `ID: ${result.result.id}` });
                        else toast({ title: "Không thể lấy thông tin bot", variant: "destructive" });
                      }} className="gap-1.5">
                        <Bot className="h-3.5 w-3.5" /> Kiểm tra Bot
                      </Button>
                    </div>
                    <div className="p-3 rounded-lg bg-muted/30 border text-xs space-y-1.5 text-muted-foreground">
                      <p className="font-medium text-foreground text-sm">Hướng dẫn nhanh:</p>
                      <ol className="list-decimal ml-4 space-y-1">
                        <li>Tạo bot tại <a href="https://t.me/BotFather" target="_blank" className="text-primary underline">@BotFather</a></li>
                        <li>Cấu hình TELEGRAM_BOT_TOKEN trong secrets</li>
                        <li>Nhấn "Cài đặt Webhook" ở trên</li>
                        <li>Người dùng liên kết từ trang Tài khoản</li>
                      </ol>
                    </div>
                  </CardContent>
                </Card>

                {/* Notification Toggles */}
                <Card>
                  <CardHeader className="pb-4">
                    <CardTitle className="text-base flex items-center gap-2"><Bell className="h-4 w-4 text-primary" /> Thông báo tự động</CardTitle>
                    <CardDescription>Bật/tắt từng loại thông báo Telegram</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {[
                      { key: "telegram_notify_deposit", label: "Thông báo nạp tiền", desc: "Gửi khi SePay cộng tiền thành công", icon: Wallet, color: "text-green-500" },
                      { key: "telegram_notify_order_status", label: "Trạng thái đơn hàng", desc: "Gửi khi đơn hàng thay đổi trạng thái", icon: CreditCard, color: "text-blue-500" },
                      { key: "telegram_notify_login", label: "Cảnh báo đăng nhập", desc: "Gửi cảnh báo kèm IP, vị trí, thiết bị", icon: Shield, color: "text-orange-500" },
                      { key: "telegram_balance_scan_enabled", label: "Quét số dư (mỗi 2h)", desc: "Tự động cảnh báo khi số dư dưới ngưỡng", icon: Clock, color: "text-purple-500" },
                    ].map((item) => (
                      <div key={item.key} className="flex items-center justify-between p-3.5 rounded-lg border hover:bg-muted/30 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="h-9 w-9 rounded-lg bg-muted/50 flex items-center justify-center">
                            <item.icon className={cn("h-4 w-4", item.color)} />
                          </div>
                          <div>
                            <p className="text-sm font-medium">{item.label}</p>
                            <p className="text-[11px] text-muted-foreground">{item.desc}</p>
                          </div>
                        </div>
                        <Switch checked={settings[item.key] !== "false"} onCheckedChange={async (v) => { await saveSetting(item.key, v ? "true" : "false"); }} />
                      </div>
                    ))}
                  </CardContent>
                </Card>

                {/* Quick Actions */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2"><Megaphone className="h-4 w-4 text-primary" /> Broadcast</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <Input value={settings.tg_broadcast_title || ""} onChange={(e) => setSettings({ ...settings, tg_broadcast_title: e.target.value })} placeholder="Tiêu đề" />
                      <Textarea value={settings.tg_broadcast_msg || ""} onChange={(e) => setSettings({ ...settings, tg_broadcast_msg: e.target.value })} placeholder="Nội dung..." rows={3} className="text-xs" />
                      <Button size="sm" className="w-full gap-1.5" onClick={async () => {
                        if (!settings.tg_broadcast_title || !settings.tg_broadcast_msg) { toast({ title: "Vui lòng nhập đủ", variant: "destructive" }); return; }
                        const result = await invokeTelegramBot({ action: "send_broadcast", title: settings.tg_broadcast_title, message: settings.tg_broadcast_msg });
                        toast({ title: `Đã gửi đến ${result.sent || 0} người dùng` });
                      }}>
                        <Send className="h-3.5 w-3.5" /> Gửi Broadcast
                      </Button>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-3">
                      <CardTitle className="text-sm flex items-center gap-2"><Bell className="h-4 w-4 text-primary" /> Quét số dư thủ công</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      <p className="text-xs text-muted-foreground">Quét tất cả user có cảnh báo số dư và gửi thông báo ngay lập tức.</p>
                      <p className="text-xs text-muted-foreground">Hệ thống tự động quét mỗi 2 giờ nếu đã bật.</p>
                      <Button variant="outline" size="sm" className="w-full gap-1.5" onClick={async () => {
                        const result = await invokeTelegramBot({ action: "balance_alert" });
                        toast({ title: `🔔 Đã gửi cảnh báo đến ${result.sent || 0} người dùng` });
                      }}>
                        🔔 Quét & gửi ngay
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {/* ===== TELEGRAM TEMPLATES - CMSNT Style ===== */}
            {activeTab === "tg_templates" && (
              <div className="space-y-6">
                {/* Info banner */}
                <Card className="border-primary/20 bg-primary/5">
                  <CardContent className="py-3">
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <MessageSquare className="h-3.5 w-3.5 text-primary" />
                      <strong>Lưu ý:</strong> Để mặc định nếu bạn không có nhu cầu tùy chỉnh. Xóa toàn bộ nội dung trong ô nếu không muốn bật thông báo.
                    </p>
                  </CardContent>
                </Card>

                {/* ===== ADMIN TEMPLATES ===== */}
                <div>
                  <h3 className="text-sm font-bold text-primary mb-3 flex items-center gap-2">
                    <Shield className="h-4 w-4" /> Thông báo cho Admin
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {[
                      {
                        key: "tg_tpl_admin_manual_order",
                        label: "🛒 Thông báo đơn hàng thủ công cho Admin",
                        vars: ["domain", "username", "trans_id", "service", "link", "comment", "quantity", "pay", "old_balance", "new_balance", "ip", "time"],
                        default: `🛒 <b>Đơn hàng thủ công mới</b> từ {domain}!\n\n<b>Thông tin đơn hàng:</b>\n- 👤 Người dùng: <b>{username}</b>\n- 🆔 Mã GD: <code>{trans_id}</code>\n- 📦 Dịch vụ: {service}\n- 🔗 Link: {link}\n- 📊 Số lượng: {quantity}\n- 💰 Thanh toán: <b>{pay}₫</b>\n- 💳 Số dư cũ: {old_balance}₫ → Mới: <b>{new_balance}₫</b>\n- 🌐 IP: <code>{ip}</code>\n- ⏰ Thời gian: {time}`,
                      },
                      {
                        key: "tg_tpl_admin_api_order",
                        label: "🔌 Thông báo đơn hàng API cho Admin",
                        vars: ["domain", "username", "trans_id", "supplier", "service", "link", "comment", "quantity", "pay", "old_balance", "new_balance", "ip", "time"],
                        default: `📦 <b>Đơn hàng mới từ API</b> 📦\n\n🆔 <b>Mã giao dịch:</b> <code>{trans_id}</code>\n👤 <b>Người dùng:</b> {username}\n🏭 <b>NCC:</b> {supplier}\n📦 <b>Dịch vụ:</b> {service}\n🔗 <b>Link:</b> {link}\n📊 <b>Số lượng:</b> {quantity}\n💰 <b>Thanh toán:</b> {pay}₫\n💳 Số dư: {old_balance}₫ → <b>{new_balance}₫</b>\n🌐 IP: <code>{ip}</code>\n⏰ {time}`,
                      },
                      {
                        key: "tg_tpl_admin_deposit",
                        label: "💳 Thông báo nạp tiền cho Admin",
                        vars: ["domain", "username", "trans_id", "method", "amount", "price", "time"],
                        default: `📢 <b>THÔNG BÁO GIAO DỊCH NẠP TIỀN MỚI</b>\n\n🕐 <b>Thời gian:</b> {time}\n👤 <b>Người dùng:</b> {username}\n🆔 <b>Mã GD:</b> <code>{trans_id}</code>\n💳 <b>Phương thức:</b> {method}\n💰 <b>Số tiền:</b> <b>{amount}₫</b>\n🏷️ <b>Giá trị:</b> {price}₫\n🌐 <b>Tên miền:</b> {domain}`,
                      },
                      {
                        key: "tg_tpl_admin_activity",
                        label: "🔔 Thông báo hành động cho Admin",
                        vars: ["domain", "username", "action", "ip", "time"],
                        default: `📢 <b>Thông Báo Hành Động Quan Trọng</b>\n\n◆ <b>Tên miền:</b> <code>{domain}</code>\n◆ <b>Người dùng:</b> <code>{username}</code>\n◆ <b>Hành động:</b> {action}\n◆ 🌐 IP: <code>{ip}</code>\n◆ ⏰ Thời gian: {time}`,
                      },
                      {
                        key: "tg_tpl_admin_referral_withdraw",
                        label: "💸 Thông báo rút số dư hoa hồng",
                        vars: ["domain", "username", "bank", "account_number", "account_name", "amount", "ip", "time"],
                        default: `🎉 <b>Yêu cầu rút hoa hồng mới</b> 🎉\n\n◆ <b>Tài khoản:</b> {username}\n◆ <b>Số tiền rút:</b> <b>{amount} VND</b>\n◆ 🏦 <b>Ngân hàng:</b> {bank}\n◆ 💳 <b>STK:</b> <code>{account_number}</code>\n◆ 👤 <b>Chủ TK:</b> {account_name}\n◆ 🌐 IP: <code>{ip}</code>\n◆ ⏰ {time}`,
                      },
                      {
                        key: "tg_tpl_admin_new_ticket",
                        label: "🎫 Thông báo khi có ticket mới",
                        vars: ["domain", "username", "subject", "content", "status", "category", "quantity", "ip", "time", "device"],
                        default: `📢 <b>Thông báo Ticket Mới</b> 📢\n\n◆ <b>Tên miền:</b> <code>{domain}</code>\n◆ <b>Người gửi:</b> <code>{username}</code>\n◆ 📋 <b>Chủ đề:</b> {subject}\n◆ 📝 <b>Nội dung:</b> {content}\n◆ 📊 <b>Trạng thái:</b> {status}\n◆ 🌐 IP: <code>{ip}</code>\n◆ ⏰ {time}\n◆ 💻 {device}`,
                      },
                      {
                        key: "tg_tpl_admin_ticket_reply",
                        label: "💬 Thông báo khi User trả lời ticket",
                        vars: ["domain", "username", "subject", "message", "category", "ip", "time", "device"],
                        default: `📩 <b>Người dùng đã phản hồi ticket của họ!</b>\n\n👤 <b>Từ:</b> {username}\n📋 <b>Chủ đề:</b> {subject}\n💬 <b>Nội dung:</b>\n{message}\n\n🌐 IP: <code>{ip}</code>\n⏰ {time}\n💻 {device}`,
                      },
                    ].map((tpl) => (
                      <TelegramTemplateCard
                        key={tpl.key}
                        templateKey={tpl.key}
                        label={tpl.label}
                        vars={tpl.vars}
                        defaultValue={tpl.default}
                        value={settings[tpl.key]}
                        onChange={(v) => setSettings({ ...settings, [tpl.key]: v })}
                        targetRole="Admin"
                      />
                    ))}
                  </div>
                </div>

                {/* ===== USER TEMPLATES ===== */}
                <div>
                  <h3 className="text-sm font-bold text-blue-500 mb-3 flex items-center gap-2">
                    <User className="h-4 w-4" /> Thông báo cho User
                  </h3>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {[
                      {
                        key: "tg_tpl_user_login",
                        label: "🔐 Thông báo đăng nhập cho User",
                        vars: ["domain", "username", "ip", "device", "time"],
                        default: `🎉 Chào mừng bạn, {username}! 🎉\n\nBạn đã đăng nhập thành công vào hệ thống <b>{domain}</b>.\n\n🕐 <b>Thời gian:</b> {time}\n🌐 <b>IP:</b> <code>{ip}</code>\n💻 <b>Thiết bị:</b> {device}\n\n⚠️ Nếu không phải bạn, hãy đổi mật khẩu ngay!`,
                      },
                      {
                        key: "tg_tpl_user_order",
                        label: "📦 Thông báo đơn hàng cho User",
                        vars: ["domain", "username", "trans_id", "service", "link", "comment", "quantity", "pay", "old_balance", "new_balance", "ip", "time"],
                        default: `🌟 <b>Thông báo giao dịch thành công!</b> 🌟\n\nChào bạn <b>{username}</b>,\n\n📦 <b>Dịch vụ:</b> {service}\n🔗 <b>Link:</b> {link}\n📊 <b>Số lượng:</b> {quantity}\n💰 <b>Thanh toán:</b> {pay}₫\n💳 Số dư: {old_balance}₫ → <b>{new_balance}₫</b>\n🆔 Mã GD: <code>{trans_id}</code>\n⏰ {time}`,
                      },
                      {
                        key: "tg_tpl_user_deposit",
                        label: "💰 Thông báo nạp tiền cho User",
                        vars: ["username", "amount", "balance_before", "balance_after", "content", "time"],
                        default: `💰 <b>Nạp tiền thành công!</b>\n\n👤 <b>Tài khoản:</b> {username}\n💵 <b>Số tiền:</b> +<b>{amount}₫</b>\n💳 Số dư trước: {balance_before}₫\n💳 Số dư sau: <b>{balance_after}₫</b>\n📝 Nội dung: {content}\n⏰ {time}`,
                      },
                      {
                        key: "tg_tpl_user_ticket_reply",
                        label: "📩 Thông báo khi Admin reply ticket cho User",
                        vars: ["username", "subject", "message", "time"],
                        default: `👋 Chào {username}!\n\nChúng tôi đã nhận được yêu cầu của bạn về <b>{subject}</b>.\nDưới đây là phản hồi từ Admin:\n\n💬 {message}\n\n⏰ {time}`,
                      },
                      {
                        key: "tg_tpl_user_balance_alert",
                        label: "⚠️ Cảnh báo số dư thấp cho User",
                        vars: ["username", "balance", "threshold"],
                        default: `⚠️ <b>Cảnh báo số dư thấp!</b>\n\n👤 Tài khoản: <b>{username}</b>\n💰 Số dư hiện tại: <b>{balance}₫</b>\n🔔 Mức cảnh báo: <b>{threshold}₫</b>\n\nVui lòng nạp thêm tiền để tiếp tục sử dụng dịch vụ.`,
                      },
                    ].map((tpl) => (
                      <TelegramTemplateCard
                        key={tpl.key}
                        templateKey={tpl.key}
                        label={tpl.label}
                        vars={tpl.vars}
                        defaultValue={tpl.default}
                        value={settings[tpl.key]}
                        onChange={(v) => setSettings({ ...settings, [tpl.key]: v })}
                        targetRole="User"
                      />
                    ))}
                  </div>
                </div>

                <Button onClick={() => saveMultipleSettings([
                  "tg_tpl_admin_manual_order", "tg_tpl_admin_api_order", "tg_tpl_admin_deposit",
                  "tg_tpl_admin_activity", "tg_tpl_admin_referral_withdraw", "tg_tpl_admin_new_ticket",
                  "tg_tpl_admin_ticket_reply",
                  "tg_tpl_user_login", "tg_tpl_user_order", "tg_tpl_user_deposit",
                  "tg_tpl_user_ticket_reply", "tg_tpl_user_balance_alert",
                ])} className="gap-2 w-full sm:w-auto">
                  <Save className="h-4 w-4" /> 💾 Save
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Provider Dialog - CMSNT Style */}
      <Dialog open={providerDialog} onOpenChange={setProviderDialog}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plug className="h-5 w-5 text-primary" />
              {editProvider ? "Sửa kết nối API" : "Thêm API cần kết nối"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            {/* Section 1: Thông tin kết nối API */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Plug className="h-4 w-4 text-primary" /> Thông tin kết nối API
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1">
                      🔌 Loại API: <span className="text-destructive">*</span>
                    </Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                      value={provForm.api_type}
                      onChange={(e) => setProvForm({ ...provForm, api_type: e.target.value })}
                    >
                      <option value="smmpanel2">API SMMPANEL2</option>
                      <option value="smmpanel">API SMMPANEL</option>
                      <option value="other">API khác</option>
                    </select>
                    <p className="text-[10px] text-muted-foreground">
                      ℹ️ API SMMPANEL2 được hỗ trợ miễn phí, API khác tính phí 200.000đ/lần
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1">
                      🌐 Domain <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      value={provForm.api_url}
                      onChange={(e) => setProvForm({ ...provForm, api_url: e.target.value })}
                      placeholder="VD: https://domain.com/"
                    />
                    <p className="text-[10px] text-muted-foreground">🔗 Nhập đầy đủ URL kèm https:// hoặc http://</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">Tên nhà cung cấp <span className="text-destructive">*</span></Label>
                    <Input value={provForm.name} onChange={(e) => setProvForm({ ...provForm, name: e.target.value })} placeholder="VD: HackLike17" />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium">API Key <span className="text-destructive">*</span></Label>
                    <div className="flex gap-2">
                      <Input
                        type={showApiKey[editProvider?.id || "new"] ? "text" : "password"}
                        value={provForm.api_key}
                        onChange={(e) => setProvForm({ ...provForm, api_key: e.target.value })}
                      />
                      <Button variant="ghost" size="icon" className="shrink-0" onClick={() => setShowApiKey(p => ({ ...p, [editProvider?.id || "new"]: !p[editProvider?.id || "new"] }))}>
                        {showApiKey[editProvider?.id || "new"] ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </Button>
                    </div>
                  </div>
                </div>

                {/* Auto-detect API */}
                <div className="rounded-lg border border-dashed bg-primary/5 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs">
                      <div className="font-medium flex items-center gap-1.5">
                        <Radio className="h-3.5 w-3.5 text-primary" /> Tự động nhận diện chuẩn API
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        Thử kết nối với SMM Panel API v2 (form / JSON / GET) và kiểm tra số dư.
                      </div>
                    </div>
                    <Button size="sm" onClick={handleDetectProvider} disabled={detectLoading || !provForm.api_url || !provForm.api_key}>
                      {detectLoading ? <RefreshCw className="h-3.5 w-3.5 mr-1 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5 mr-1" />}
                      Auto Detect
                    </Button>
                  </div>
                  {detectResult && (
                    detectResult.ok ? (
                      <div className="text-[11px] bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/30 rounded px-2 py-1.5 space-y-0.5">
                        <div>✓ Nhận diện chuẩn: <b>{detectResult.api_type}</b></div>
                        <div>Số dư: <b>{detectResult.balance ?? "?"}</b> {detectResult.currency || ""}</div>
                        <div>Số dịch vụ: <b>{detectResult.service_count ?? 0}</b></div>
                      </div>
                    ) : (
                      <div className="text-[11px] bg-destructive/10 text-destructive border border-destructive/30 rounded px-2 py-1.5">
                        ✗ {detectResult.error || "Không kết nối được"}
                      </div>
                    )
                  )}
                </div>

                <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
                  <Switch checked={provForm.is_active} onCheckedChange={(v) => setProvForm({ ...provForm, is_active: v })} />
                  <div>
                    <Label className="text-sm font-medium">Kích hoạt nhà cung cấp</Label>
                    <p className="text-[10px] text-muted-foreground">Bật/tắt sử dụng API này trong hệ thống</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Section 2: Cài đặt đồng bộ dữ liệu */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <RefreshCw className="h-4 w-4 text-primary" /> Cài đặt đồng bộ dữ liệu
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1">
                      📦 Đồng bộ dịch vụ từ API <span className="text-destructive">*</span>
                    </Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                      value={provForm.auto_sync_services ? "on" : "off"}
                      onChange={(e) => setProvForm({ ...provForm, auto_sync_services: e.target.value === "on" })}
                    >
                      <option value="on">ON - Đồng bộ tự động</option>
                      <option value="off">OFF - Tắt đồng bộ</option>
                    </select>
                    <p className="text-[10px] text-muted-foreground">
                      ℹ️ Hệ thống sẽ tự động đồng bộ tất cả dịch vụ từ API vào website của bạn, nếu OFF bạn cần phải tạo dịch vụ thủ công.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1">
                      💰 Cập nhật giá bán tự động <span className="text-destructive">*</span>
                    </Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                      value={provForm.auto_sync_prices ? "on" : "off"}
                      onChange={(e) => setProvForm({ ...provForm, auto_sync_prices: e.target.value === "on" })}
                    >
                      <option value="on">ON - Cập nhật tự động</option>
                      <option value="off">OFF - Giữ giá thủ công</option>
                    </select>
                    <p className="text-[10px] text-muted-foreground">
                      ℹ️ Khi giá sản phẩm thay đổi ở API, hệ thống sẽ tự động cập nhật
                    </p>
                  </div>
                </div>

                {/* Markup per rank */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { key: "markup_retail", label: "Tăng giá bán Lẻ", color: "text-primary" },
                    { key: "markup_collaborator", label: "Tăng giá bán CTV", color: "text-amber-600" },
                    { key: "markup_agent", label: "Tăng giá bán Đại lý", color: "text-emerald-600" },
                    { key: "markup_distributor", label: "Tăng giá bán NPP", color: "text-purple-600" },
                  ].map(({ key, label, color }) => (
                    <div key={key} className="space-y-2">
                      <Label className={`text-[11px] font-medium ${color}`}>
                        % {label} <span className="text-destructive">*</span>
                      </Label>
                      <div className="flex items-center gap-1">
                        <Input
                          type="number"
                          value={(provForm as any)[key]}
                          onChange={(e) => setProvForm({ ...provForm, [key]: e.target.value })}
                          className="text-center"
                          min="0"
                        />
                        <span className="text-sm text-muted-foreground font-medium">%</span>
                      </div>
                      <p className="text-[9px] text-muted-foreground">
                        Nhập 10 để tăng giá {label.toLowerCase()} thêm 10% so với giá vốn, nhập 0 để giữ nguyên
                      </p>
                    </div>
                  ))}
                </div>

                <Separator />

                {/* Currency & pricing mode */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1">
                      💱 Tỷ giá tiền tệ quốc tế (nếu có) <span className="text-destructive">*</span>
                    </Label>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        value={provForm.currency_rate}
                        onChange={(e) => setProvForm({ ...provForm, currency_rate: e.target.value })}
                        min="0"
                        step="0.01"
                      />
                      <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">VND</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground">
                      ℹ️ Nếu giá dịch vụ của API giống giá tiền tệ của bạn, hãy nhập 1. Nếu website bạn sử dụng VND nhưng giá dịch vụ API là USD, hãy nhập tỷ giá của 1 USD.
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1">
                      🏷️ Định dạng giá bán của API <span className="text-destructive">*</span>
                    </Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                      value={provForm.pricing_mode}
                      onChange={(e) => setProvForm({ ...provForm, pricing_mode: e.target.value })}
                    >
                      <option value="per_1000">Giá của 1000 lượt</option>
                      <option value="per_1">Giá của 1 lượt</option>
                    </select>
                    <p className="text-[10px] text-muted-foreground">
                      Vui lòng kiểm tra API xem giá của API là giá của 1 lượt hay 1000 lượt.
                    </p>
                  </div>
                </div>

                <Separator />

                {/* Name sync & HTML filter */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1">
                      🔤 Cập nhật tên & mô tả tự động <span className="text-destructive">*</span>
                    </Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                      value={provForm.auto_sync_names ? "on" : "off"}
                      onChange={(e) => setProvForm({ ...provForm, auto_sync_names: e.target.value === "on" })}
                    >
                      <option value="on">ON - Cập nhật tự động</option>
                      <option value="off">OFF - Giữ nguyên tên hiện tại</option>
                    </select>
                    <p className="text-[10px] text-muted-foreground">
                      ℹ️ Tự động cập nhật tên và mô tả sản phẩm từ API
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-medium flex items-center gap-1">
                      {"</>"}  Lọc HTML trong nội dung API <span className="text-destructive">*</span>
                    </Label>
                    <select
                      className="w-full h-9 rounded-md border border-input bg-background px-3 text-sm"
                      value={provForm.filter_html ? "on" : "off"}
                      onChange={(e) => setProvForm({ ...provForm, filter_html: e.target.value === "on" })}
                    >
                      <option value="on">ON - Kích hoạt bảo vệ</option>
                      <option value="off">OFF - Tắt bảo vệ</option>
                    </select>
                    <p className="text-[10px] text-muted-foreground">
                      🛡️ Bảo vệ website bằng cách lọc mã HTML độc hại từ API
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Section 3: Cài đặt khác */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Settings className="h-4 w-4 text-primary" /> Cài đặt khác
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label className="text-xs font-medium flex items-center gap-1">
                    📋 Giới hạn đồng bộ đơn hàng <span className="text-destructive">*</span>
                  </Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={provForm.order_sync_limit}
                      onChange={(e) => setProvForm({ ...provForm, order_sync_limit: e.target.value })}
                      min="10"
                      max="500"
                      className="max-w-[200px]"
                    />
                    <span className="text-sm text-muted-foreground font-medium">Đơn hàng</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">
                    ℹ️ Số lượng đơn hàng tối đa được cập nhật trạng thái trong 1 lần chạy cron. Khuyến nghị: 50-100 đơn hàng.
                  </p>
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-medium">Markup chung % (fallback)</Label>
                  <Input
                    type="number"
                    value={provForm.markup_percent}
                    onChange={(e) => setProvForm({ ...provForm, markup_percent: e.target.value })}
                    placeholder="20"
                    className="max-w-[200px]"
                  />
                  <p className="text-[10px] text-muted-foreground">VD: nhập 20 → giá bán = giá gốc × 1.20 (dùng khi không có markup theo cấp bậc)</p>
                </div>
              </CardContent>
            </Card>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setProviderDialog(false)}>Hủy</Button>
            <Button onClick={saveProvider} className="gap-2 bg-gradient-to-r from-primary to-primary/80">
              <Plug className="h-4 w-4" />
              {editProvider ? "Cập nhật API" : "Kết nối API ngay"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Bank Dialog */}
      <Dialog open={bankDialog} onOpenChange={setBankDialog}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
          <DialogHeader><DialogTitle>{editBank ? "Sửa tài khoản ngân hàng" : "Thêm tài khoản ngân hàng"}</DialogTitle></DialogHeader>
          <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
            {/* VietQR Bank Selector */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" />Chọn ngân hàng từ VietQR</Label>
              {vietqrLoading ? (
                <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/30 border">
                  <RefreshCw className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-sm text-muted-foreground">Đang tải danh sách ngân hàng...</span>
                </div>
              ) : vietqrBanks.length > 0 ? (
                <ScrollArea className="h-48 rounded-lg border bg-muted/20">
                  <div className="p-1.5 space-y-0.5">
                    {vietqrBanks.map((vb: any) => (
                      <button
                        key={vb.bin}
                        type="button"
                        onClick={() => setBankForm({ ...bankForm, bank_code: vb.code, bank_name: vb.shortName })}
                        className={cn(
                          "w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-left transition-colors text-sm",
                          bankForm.bank_code === vb.code ? "bg-primary/10 ring-1 ring-primary/30" : "hover:bg-muted/60"
                        )}
                      >
                        <img src={vb.logo} alt={vb.shortName} className="h-6 w-10 object-contain shrink-0" onError={(e) => (e.currentTarget.style.display = "none")} />
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-xs truncate">{vb.shortName}</p>
                          <p className="text-[10px] text-muted-foreground truncate">{vb.name}</p>
                        </div>
                        <span className="text-[10px] text-muted-foreground font-mono shrink-0">{vb.code}</span>
                        {bankForm.bank_code === vb.code && <CheckCircle className="h-4 w-4 text-primary shrink-0" />}
                      </button>
                    ))}
                  </div>
                </ScrollArea>
              ) : null}
            </div>

            <Separator />

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Mã ngân hàng</Label>
                <div className="flex items-center gap-2">
                  {bankForm.bank_code && (
                    <img src={`https://api.vietqr.io/img/${bankForm.bank_code}.png`} alt="" className="h-6 w-auto" onError={(e) => (e.currentTarget.style.display = "none")} />
                  )}
                  <Input value={bankForm.bank_code} onChange={(e) => setBankForm({ ...bankForm, bank_code: e.target.value })} placeholder="VCB, MB, TCB..." className="flex-1" />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Tên ngân hàng</Label>
                <Input value={bankForm.bank_name} onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })} placeholder="Vietcombank" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Số tài khoản</Label>
              <Input value={bankForm.account_number} onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Chủ tài khoản</Label>
              <Input value={bankForm.account_name} onChange={(e) => setBankForm({ ...bankForm, account_name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Switch checked={bankForm.is_active} onCheckedChange={(v) => setBankForm({ ...bankForm, is_active: v })} />
                <Label>Kích hoạt</Label>
              </div>
              <div className="space-y-2">
                <Label>Thứ tự</Label>
                <Input type="number" value={bankForm.sort_order} onChange={(e) => setBankForm({ ...bankForm, sort_order: parseInt(e.target.value) || 0 })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBankDialog(false)}>Hủy</Button>
            <Button onClick={saveBank}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Price Compare Dialog */}
      <Dialog open={priceCompareDialog} onOpenChange={setPriceCompareDialog}>
        <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-primary" />
              So sánh giá - {priceCompareProvider?.name}
            </DialogTitle>
          </DialogHeader>

          {/* Controls */}
          <div className="flex flex-wrap items-end gap-3 pb-3 border-b">
            <div className="space-y-1">
              <Label className="text-xs">Markup %</Label>
              <div className="flex gap-1.5">
                <Input
                  type="number"
                  value={priceCompareMarkup}
                  onChange={(e) => setPriceCompareMarkup(e.target.value)}
                  className="w-24 h-8 text-sm"
                />
                <Button size="sm" variant="outline" className="h-8 gap-1" onClick={recompareWithMarkup} disabled={priceCompareLoading}>
                  <RefreshCw className={cn("h-3 w-3", priceCompareLoading && "animate-spin")} /> Tính lại
                </Button>
              </div>
            </div>
            <div className="flex gap-1.5 ml-auto">
              {(["all", "changed", "increased", "decreased"] as const).map((f) => (
                <Button
                  key={f}
                  size="sm"
                  variant={priceCompareFilter === f ? "default" : "outline"}
                  className="h-8 text-xs"
                  onClick={() => setPriceCompareFilter(f)}
                >
                  {f === "all" ? "Tất cả" : f === "changed" ? "Thay đổi" : f === "increased" ? "↑ Tăng" : "↓ Giảm"}
                </Button>
              ))}
            </div>
          </div>

          {/* Summary stats */}
          {priceCompareData?.success && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-2">
              <div className="text-center p-2 rounded-lg border bg-muted/30">
                <p className="text-lg font-bold">{priceCompareData.total}</p>
                <p className="text-[10px] text-muted-foreground">Tổng DV</p>
              </div>
              <div className="text-center p-2 rounded-lg border bg-primary/5">
                <p className="text-lg font-bold text-primary">{priceCompareData.changed}</p>
                <p className="text-[10px] text-muted-foreground">Thay đổi</p>
              </div>
              <div className="text-center p-2 rounded-lg border">
                <p className="text-lg font-bold">{priceCompareData.unchanged}</p>
                <p className="text-[10px] text-muted-foreground">Giữ nguyên</p>
              </div>
              <div className="text-center p-2 rounded-lg border">
                <p className="text-lg font-bold">{priceCompareData.markup_percent}%</p>
                <p className="text-[10px] text-muted-foreground">Markup</p>
              </div>
            </div>
          )}

          {/* Table */}
          <ScrollArea className="flex-1 min-h-0">
            {priceCompareLoading ? (
              <div className="flex items-center justify-center py-12 text-muted-foreground">
                <RefreshCw className="h-5 w-5 animate-spin mr-2" /> Đang tải dữ liệu giá...
              </div>
            ) : priceCompareData?.comparisons ? (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Dịch vụ</TableHead>
                      <TableHead className="text-xs text-right">Giá NCC</TableHead>
                      <TableHead className="text-xs text-right">Giá cũ</TableHead>
                      <TableHead className="text-xs text-right">Giá mới</TableHead>
                      <TableHead className="text-xs text-right">Chênh lệch</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(priceCompareData.comparisons as any[])
                      .filter((c: any) => {
                        if (priceCompareFilter === "all") return true;
                        if (priceCompareFilter === "changed") return c.changed;
                        if (priceCompareFilter === "increased") return c.price_diff > 0;
                        if (priceCompareFilter === "decreased") return c.price_diff < 0;
                        return true;
                      })
                      .map((c: any) => (
                        <TableRow key={c.service_id} className={cn(c.changed && "bg-accent/30")}>
                          <TableCell className="text-xs max-w-[200px]">
                            <p className="truncate font-medium">{c.name}</p>
                            <p className="text-[10px] text-muted-foreground">ID: {c.provider_service_id}</p>
                          </TableCell>
                          <TableCell className="text-xs text-right font-mono text-muted-foreground">
                            {Number(c.provider_rate).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-xs text-right font-mono">
                            {Number(c.old_price).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-xs text-right font-mono font-bold">
                            {Number(c.new_price).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-xs text-right">
                            {c.price_diff !== 0 ? (
                              <span className={cn("inline-flex items-center gap-0.5 font-bold", c.price_diff > 0 ? "text-destructive" : "text-green-600 dark:text-green-400")}>
                                {c.price_diff > 0 ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                                {c.price_diff > 0 ? "+" : ""}{Number(c.price_diff).toLocaleString()}
                              </span>
                            ) : (
                              <span className="text-muted-foreground"><Minus className="h-3 w-3 inline" /></span>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">Không có dữ liệu</div>
            )}
          </ScrollArea>

          <DialogFooter className="border-t pt-3">
            <Button variant="outline" onClick={() => setPriceCompareDialog(false)}>Đóng</Button>
            <Button
              onClick={applyPriceSync}
              disabled={priceSyncing || !priceCompareData?.changed}
              className="gap-1.5"
            >
              {priceSyncing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Áp dụng {priceCompareData?.changed || 0} thay đổi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

import { useState, useEffect, useCallback, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useSearchParams, Link } from "react-router-dom";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { htmlToText } from "@/lib/sanitize";
import {
  ShoppingCart, Link2, Loader2, Calendar as CalendarIcon, Clock, CheckCircle,
  XCircle, RefreshCw, AlertTriangle, ExternalLink, Sparkles, Copy, Trash2, RotateCcw, MessageSquare,
  Search, ChevronDown, ClipboardCopy, ArrowUpDown, BookmarkPlus, Bookmark, MoreVertical
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import FacebookReactions from "@/components/FacebookReactions";
import FlashSaleBanner from "@/components/FlashSaleBanner";
import SweetAlert from "@/components/SweetAlert";
import ServerSelector from "@/components/ServerSelector";

const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: typeof Clock }> = {
  pending: { label: "Chờ xử lý", variant: "secondary", icon: Clock },
  scheduled: { label: "Đã lên lịch", variant: "outline", icon: CalendarIcon },
  processing: { label: "Đang chạy", variant: "default", icon: RefreshCw },
  completed: { label: "Hoàn thành", variant: "outline", icon: CheckCircle },
  cancelled: { label: "Đã hủy", variant: "destructive", icon: XCircle },
  partial: { label: "1 phần", variant: "secondary", icon: AlertTriangle },
};

export default function Services() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<"order" | "mass-order" | "history">("order");
  const [selectedService, setSelectedService] = useState<any>(null);
  const [orderLink, setOrderLink] = useState("");
  const [orderQuantity, setOrderQuantity] = useState("");
  const [orderNote, setOrderNote] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [gettingLink, setGettingLink] = useState(false);
  const [getlinkResult, setGetlinkResult] = useState<{ type: "success" | "error" | "idle"; message: string; platform?: string } | null>(null);
  const [selectedReaction, setSelectedReaction] = useState("like");
  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [selectedServer, setSelectedServer] = useState<any>(null);
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkLinks, setBulkLinks] = useState("");
  const [bulkProcessing, setBulkProcessing] = useState(false);
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "info" | "error" | "warning" | "loading"; title: string; description?: string }>({ open: false, type: "success", title: "" });

  // History tab state
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState("all");
  const [historyPerPage, setHistoryPerPage] = useState(10);
  const [historyPage, setHistoryPage] = useState(1);
  const [historySelected, setHistorySelected] = useState<Set<string>>(new Set());
  const [historySortDir, setHistorySortDir] = useState<"asc" | "desc">("desc");
  const [scheduleMode, setScheduleMode] = useState(false);
  const [scheduledDate, setScheduledDate] = useState<Date | undefined>(undefined);
  const [scheduledTime, setScheduledTime] = useState("12:00");

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState<any>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState("");

  // Drip-feed state
  const [dripFeed, setDripFeed] = useState(false);
  const [dripRuns, setDripRuns] = useState("1");
  const [dripInterval, setDripInterval] = useState("60");

  // AI Comment state
  const [aiCommentOpen, setAiCommentOpen] = useState(false);
  const [aiTopic, setAiTopic] = useState("");
  const [aiCount, setAiCount] = useState("10");
  const [aiStyle, setAiStyle] = useState("natural");
  const [aiLanguage, setAiLanguage] = useState("vi");
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiComments, setAiComments] = useState<string[]>([]);
  const [commentText, setCommentText] = useState("");

  // Order Template state
  const [templateName, setTemplateName] = useState("");
  const [showSaveTemplate, setShowSaveTemplate] = useState(false);
  const [savingTemplate, setSavingTemplate] = useState(false);

  // Mass Order CSV state
  const [csvContent, setCsvContent] = useState("");
  const [csvParsed, setCsvParsed] = useState<{ service_id: string; link: string; quantity: number }[]>([]);
  const [csvProcessing, setCsvProcessing] = useState(false);
  const [csvResults, setCsvResults] = useState<{ success: number; fail: number } | null>(null);

  // Fetch order templates
  const { data: orderTemplates = [], refetch: refetchTemplates } = useQuery({
    queryKey: ["order-templates", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("order_templates")
        .select("*, services(name)")
        .eq("user_id", user?.id)
        .order("updated_at", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  // Fetch SMM panel settings
  const { data: smmSettings } = useQuery({
    queryKey: ["smm-panel-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("*").in("key", [
        "enable_multiple_order", "show_maintenance_services", "vat_percent", "enable_schedule_order", "enable_ai_comment", "show_comment_box", "pricing_mode", "local_currency", "no_loss_selling"
      ]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
  });

  // Fetch user rank for discount
  const { data: userRank } = useQuery({
    queryKey: ["user-rank", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase.rpc("get_user_rank", { p_user_id: user.id });
      return data?.[0] || null;
    },
    enabled: !!user?.id,
  });

  const multipleOrderEnabled = smmSettings?.enable_multiple_order !== "false";
  // Per-category bulk order check
  const categoryBulkEnabled = selectedService?.categories?.enable_bulk_order === true;
  const effectiveBulkEnabled = multipleOrderEnabled && categoryBulkEnabled;
  const showMaintenanceServices = smmSettings?.show_maintenance_services === "true";
  const vatPercent = parseFloat(smmSettings?.vat_percent || "0") || 0;
  const scheduleOrderEnabled = smmSettings?.enable_schedule_order === "true";
  const aiCommentEnabled = smmSettings?.enable_ai_comment === "true";
  const showCommentBox = smmSettings?.show_comment_box !== "false";
  const pricingMode = smmSettings?.pricing_mode || "per_1000";
  const currencySymbol = smmSettings?.local_currency || "VND";
  const currencyLabel = currencySymbol === "VND" ? "đ" : currencySymbol;
  const noLossSelling = smmSettings?.no_loss_selling === "true";
  const rankDiscount = userRank?.rank_discount || 0;

  // Apply rank discount to service price, with optional no-loss floor
  const getDiscountedPrice = (basePer1000: number) => {
    let discounted = basePer1000 * (1 - rankDiscount / 100);
    // No loss selling: price can't go below base (no negative margin)
    if (noLossSelling && discounted < basePer1000 * 0.5) {
      discounted = basePer1000 * 0.5; // floor at 50% to prevent extreme discounts
    }
    return discounted;
  };

  // Realtime
  useEffect(() => {
    const channel = supabase
      .channel("services-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "services" }, () => queryClient.invalidateQueries({ queryKey: ["services"] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  // Fetch services filtered by current category
  const selectedCategory = searchParams.get("category");
  const selectedPlatform = searchParams.get("platform");

  const { data: services } = useQuery({
    queryKey: ["services"],
    queryFn: async () => {
      const { data } = await supabase
        .from("services")
        .select("id, category_id, name, description, price_per_1000, min_quantity, max_quantity, provider_service_id, provider_id, is_active, sort_order, created_at, order_mode, enable_reactions, name_color, server_status, server_status_color, reaction_mode, service_type, allow_dripfeed, allow_refill, allow_cancel, avg_completion_time, rank_prices, categories(name, icon, platform_id, enable_bulk_order, platforms(name, icon, slug, auto_getlink))")
        .eq("is_active", true)
        .order("sort_order");
      return data || [];
    },
  });

  // Filtered services for current category
  const filteredServices = useMemo(() => {
    if (!services) return [];
    return services.filter((s: any) => {
      // Hide maintenance services unless setting is enabled
      if (!showMaintenanceServices && s.server_status === "maintenance") return false;
      if (selectedCategory) return s.category_id === selectedCategory;
      if (selectedPlatform) return s.categories?.platform_id === selectedPlatform;
      return true;
    });
  }, [services, selectedCategory, selectedPlatform, showMaintenanceServices]);

  // Get category name for header
  const currentCategoryName = filteredServices[0]?.categories?.name || "Dịch vụ";
  const currentPlatformName = filteredServices[0]?.categories?.platforms?.name || "";

  // Smart auto-select: pick the best/strongest server based on status, speed, and popularity
  const getBestService = useCallback((svcs: any[]) => {
    if (svcs.length === 0) return null;
    // Priority scoring: active+fast > active > slow > maintenance
    const statusScore: Record<string, number> = {
      fast: 100, active: 80, slow: 40, maintenance: 0, stopped: -10, offline: -20,
    };
    // Score each service
    const scored = svcs.map((s: any) => {
      let score = statusScore[s.server_status || "active"] ?? 50;
      // Prefer services with lower sort_order (admin-defined priority)
      score -= (s.sort_order || 0) * 0.1;
      // Prefer services with lower price (better value)
      score += Math.max(0, 100 - (s.price_per_1000 || 0) / 100);
      return { svc: s, score };
    });
    scored.sort((a, b) => b.score - a.score);
    return scored[0]?.svc || svcs[0];
  }, []);

  // Auto-select best service when category/platform changes
  useEffect(() => {
    const serviceId = searchParams.get("service");
    if (serviceId && services) {
      const svc = services.find((s: any) => s.id === serviceId);
      if (svc) { setSelectedService(svc); return; }
    }
    if (filteredServices.length > 0 && !selectedService) {
      const best = getBestService(filteredServices);
      setSelectedService(best);
    }
  }, [searchParams, services, filteredServices, getBestService]);

  // Orders for history tab
  const { data: orders } = useQuery({
    queryKey: ["my-orders", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("orders")
        .select("*, services(name, category_id)")
        .order("created_at", { ascending: false })
        .limit(500);
      return data || [];
    },
    enabled: !!user,
  });

  // History filtering/pagination
  const filteredOrders = useMemo(() => {
    if (!orders) return [];
    let result = [...orders];
    if (historyStatus !== "all") result = result.filter((o: any) => o.status === historyStatus);
    if (historySearch.trim()) {
      const q = historySearch.toLowerCase();
      result = result.filter((o: any) =>
        o.id?.toLowerCase().includes(q) ||
        o.link?.toLowerCase().includes(q) ||
        o.services?.name?.toLowerCase().includes(q) ||
        o.provider_order_id?.toLowerCase().includes(q)
      );
    }
    if (historySortDir === "asc") result.reverse();
    return result;
  }, [orders, historyStatus, historySearch, historySortDir]);

  const historyTotalPages = Math.max(1, Math.ceil(filteredOrders.length / historyPerPage));
  const paginatedOrders = filteredOrders.slice((historyPage - 1) * historyPerPage, historyPage * historyPerPage);

  const toggleHistorySelect = (id: string) => {
    setHistorySelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };
  const toggleHistoryAll = () => {
    if (historySelected.size === paginatedOrders.length) setHistorySelected(new Set());
    else setHistorySelected(new Set(paginatedOrders.map((o: any) => o.id)));
  };
  const copyHistoryField = (field: "stt" | "uid") => {
    const items = paginatedOrders.filter((o: any) => historySelected.has(o.id));
    if (!items.length) { toast({ title: "Chọn ít nhất 1 dòng" }); return; }
    const text = items.map((o: any, i: number) => field === "stt" ? String(filteredOrders.indexOf(o) + 1) : (o.link || "")).join("\n");
    navigator.clipboard.writeText(text);
    toast({ title: `Đã sao chép ${items.length} ${field === "stt" ? "STT" : "UID"}` });
  };

  // Helpers
  const detectPlatformType = (service: any): string | null => {
    const platSlug = service?.categories?.platforms?.slug?.toLowerCase() || "";
    const platName = service?.categories?.platforms?.name?.toLowerCase() || "";
    if (platSlug.includes("facebook") || platName.includes("facebook")) return "facebook";
    if (platSlug.includes("tiktok") || platName.includes("tiktok")) return "tiktok";
    return null;
  };

  const isAutoGetlinkEnabled = (service: any): boolean => {
    return service?.categories?.platforms?.auto_getlink === true;
  };

  const autoGetLink = useCallback(async (link: string, service: any): Promise<{ result: string; success: boolean; error?: string }> => {
    if (!service || !link.trim()) return { result: link, success: false };
    if (!isAutoGetlinkEnabled(service)) return { result: link, success: false };
    const platformType = detectPlatformType(service);
    if (!platformType) return { result: link, success: false };
    // Validate link format more strictly
    const isUrl = /^https?:\/\//.test(link) || link.includes(".com/") || link.includes(".vn/");
    if (!isUrl) return { result: link, success: false };
    try {
      let action = "";
      let body: Record<string, string> = {};
      if (platformType === "facebook") { action = "get-link-uid"; body = { link }; }
      else if (platformType === "tiktok") { action = "get-tiktok-info"; body = { link }; }
      if (!action) return { result: link, success: false };
      const { data, error } = await supabase.functions.invoke("hacklike-proxy", { body: { action, ...body } });
      if (error) return { result: link, success: false, error: "Không thể kết nối API" };
      if (data?.error) return { result: link, success: false, error: data.error };
      if (data && !data.error) {
        if (platformType === "facebook") {
          const extractedUid = data?.id ?? data?.uid ?? data?.msg ?? data?.data?.id ?? data?.data?.uid;
          if ((data?.status === 1 || !!extractedUid) && extractedUid) {
            return { result: String(extractedUid), success: true };
          }
        }
        if (platformType === "tiktok" && data.link) return { result: String(data.link), success: true };
      }
      return { result: link, success: false, error: "Không thể trích xuất UID/link từ URL này" };
    } catch { return { result: link, success: false, error: "Lỗi kết nối" }; }
  }, []);

  const handleLinkBlur = useCallback(async () => {
    if (!selectedService || !orderLink.trim() || gettingLink) return;
    if (!isAutoGetlinkEnabled(selectedService)) return;
    const platformType = detectPlatformType(selectedService);
    // Only trigger for URLs
    const isUrl = /^https?:\/\//.test(orderLink) || orderLink.includes(".com/") || orderLink.includes(".vn/");
    if (!isUrl) return;
    
    setGettingLink(true);
    setGetlinkResult({ type: "idle", message: `Đang trích xuất ${platformType === "facebook" ? "UID Facebook" : "link TikTok"}...`, platform: platformType || undefined });
    setSweetAlert({ open: true, type: "loading", title: "Đang Get Link...", description: platformType === "facebook" ? "Đang trích xuất UID Facebook từ link..." : "Đang lấy thông tin TikTok..." });
    
    const { result, success, error } = await autoGetLink(orderLink, selectedService);
    
    if (success && result !== orderLink) {
      setOrderLink(result);
      setGetlinkResult({ type: "success", message: `Đã trích xuất thành công: ${result}`, platform: platformType || undefined });
      setSweetAlert({ open: true, type: "success", title: "Cập nhật thành công!", description: `${platformType === "facebook" ? "Facebook UID" : "TikTok link"}: ${result}` });
    } else if (!success && error) {
      setGetlinkResult({ type: "error", message: error, platform: platformType || undefined });
      setSweetAlert({ open: true, type: "error", title: "Không thể Get Link", description: error });
    } else {
      setGetlinkResult(null);
      setSweetAlert({ open: false, type: "info", title: "" });
    }
    setGettingLink(false);
  }, [selectedService, orderLink, gettingLink, autoGetLink]);

  const formatPrice = (p: number) => new Intl.NumberFormat("vi-VN").format(p);

  // CSV Mass Order functions
  const parseCsvContent = (text: string) => {
    const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
    const parsed: { service_id: string; link: string; quantity: number }[] = [];
    for (const line of lines) {
      const parts = line.split("|").map(p => p.trim());
      if (parts.length >= 3) {
        const qty = parseInt(parts[2]);
        if (!isNaN(qty) && qty > 0 && parts[0] && parts[1]) {
          parsed.push({ service_id: parts[0], link: parts[1], quantity: qty });
        }
      }
    }
    setCsvParsed(parsed);
  };

  const handleCsvMassOrder = async () => {
    if (csvParsed.length === 0 || !profile) return;
    setCsvProcessing(true);
    setCsvResults(null);
    setSweetAlert({ open: true, type: "loading", title: "Đang xử lý Mass Order...", description: `${csvParsed.length} đơn hàng` });
    let success = 0, fail = 0;
    for (const row of csvParsed) {
      const svc = services?.find((s: any) => s.id === row.service_id);
      if (!svc) { fail++; continue; }
      const price = getDiscountedPrice(svc.price_per_1000);
      const charge = (row.quantity / 1000) * price;
      const vatAmt = vatPercent > 0 ? charge * vatPercent / 100 : 0;
      const totalCharge = charge + vatAmt;
      
      const { error, data: newCsvOrder } = await supabase.from("orders").insert({
        user_id: profile.user_id,
        service_id: row.service_id,
        link: row.link,
        quantity: row.quantity,
        charge: Math.round(totalCharge * 100) / 100,
      }).select("id").single();
      
      if (!error) {
        await supabase.from("profiles").update({ balance: (profile.balance || 0) - totalCharge }).eq("user_id", profile.user_id);
        success++;
        // Gửi đơn tự động lên nhà cung cấp
        if (svc?.order_mode === "auto" && newCsvOrder?.id) {
          supabase.functions.invoke("place-order", { body: { order_id: newCsvOrder.id } });
        }
      } else {
        fail++;
      }
    }
    setCsvProcessing(false);
    setCsvResults({ success, fail });
    setSweetAlert({ open: true, type: success > 0 ? "success" : "error", title: `Hoàn thành: ${success}/${csvParsed.length} đơn`, description: fail > 0 ? `${fail} đơn thất bại` : undefined });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["profile"] });
  };

  // Check if service is a comment service
  const isCommentService = (svc: any) => {
    if (!svc) return false;
    const name = (svc.name || "").toLowerCase();
    return name.includes("comment") || name.includes("bình luận") || name.includes("cmt") || name.includes("review") || name.includes("đánh giá");
  };

  // AI Comment generation
  const handleGenerateComments = async () => {
    if (!aiTopic.trim()) {
      toast({ title: "Lỗi", description: "Vui lòng nhập chủ đề/nội dung bài viết", variant: "destructive" });
      return;
    }
    setAiGenerating(true);
    setAiComments([]);
    try {
      const { data, error } = await supabase.functions.invoke("generate-comments", {
        body: { topic: aiTopic, count: parseInt(aiCount) || 10, language: aiLanguage, style: aiStyle },
      });
      if (error) throw error;
      if (data?.error) {
        toast({ title: "Lỗi AI", description: data.error, variant: "destructive" });
      } else if (data?.comments) {
        setAiComments(data.comments.map((c: any) => c.text));
        toast({ title: `✨ Đã tạo ${data.comments.length} bình luận!` });
      }
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message || "Không thể tạo bình luận", variant: "destructive" });
    }
    setAiGenerating(false);
  };

  const useAiComments = () => {
    if (aiComments.length === 0) return;
    // Fill comment box with generated comments
    setCommentText(aiComments.join("\n"));
    setAiCommentOpen(false);
    toast({ title: "✅ Đã điền bình luận vào ô nhập", description: `${aiComments.length} bình luận đã được thêm` });
  };

  const copyAllComments = () => {
    navigator.clipboard.writeText(aiComments.join("\n"));
    toast({ title: "📋 Đã sao chép tất cả bình luận!" });
  };

  // Coupon validation
  const applyCoupon = async () => {
    if (!couponCode.trim()) return;
    setCouponLoading(true);
    setCouponError("");
    setCouponApplied(null);
    const { data, error } = await supabase.from("gift_codes").select("*").eq("code", couponCode.trim().toUpperCase()).eq("is_active", true).single();
    if (error || !data) {
      setCouponError("Mã không hợp lệ hoặc đã hết hạn");
      setCouponLoading(false);
      return;
    }
    if (data.expires_at && new Date(data.expires_at) < new Date()) {
      setCouponError("Mã đã hết hạn");
      setCouponLoading(false);
      return;
    }
    if (data.max_uses > 0 && data.used_count >= data.max_uses) {
      setCouponError("Mã đã hết lượt sử dụng");
      setCouponLoading(false);
      return;
    }
    // Check if user already used this code
    const { data: usage } = await supabase.from("gift_code_usages").select("id").eq("code_id", data.id).eq("user_id", user?.id || "").single();
    if (usage) {
      setCouponError("Bạn đã sử dụng mã này rồi");
      setCouponLoading(false);
      return;
    }
    setCouponApplied(data);
    toast({ title: "✅ Áp dụng mã thành công!", description: `Giảm ${data.type === "percent" ? data.value + "%" : formatPrice(data.value) + " " + currencyLabel}` });
    setCouponLoading(false);
  };

  const removeCoupon = () => { setCouponApplied(null); setCouponCode(""); setCouponError(""); };

  const selectService = (svc: any) => {
    setSelectedService(svc);
    setOrderQuantity("");
    setGetlinkResult(null);
    // Reset bulk mode if category doesn't support it
    if (!svc?.categories?.enable_bulk_order) {
      setBulkMode(false);
    }
  };

  // Order Template handlers
  const saveTemplate = async () => {
    if (!templateName.trim() || !selectedService) return;
    setSavingTemplate(true);
    const templateData = {
      user_id: user?.id!,
      name: templateName.trim(),
      service_id: selectedService.id,
      link: orderLink,
      quantity: parseInt(orderQuantity) || 0,
      reaction: selectedReaction || null,
      drip_feed: dripFeed,
      drip_feed_runs: parseInt(dripRuns) || 1,
      drip_feed_interval: parseInt(dripInterval) || 60,
      comment_text: commentText || null,
    };
    const { error } = await supabase.from("order_templates").insert(templateData);
    if (error) {
      toast({ title: "Lỗi", description: "Không thể lưu mẫu", variant: "destructive" });
    } else {
      setSweetAlert({ open: true, type: "success", title: "Đã lưu mẫu!", description: `Mẫu "${templateName}" đã được lưu` });
      setTemplateName("");
      setShowSaveTemplate(false);
      refetchTemplates();
    }
    setSavingTemplate(false);
  };

  const loadTemplate = (tpl: any) => {
    if (tpl.service_id) {
      const svc = services?.find((s: any) => s.id === tpl.service_id);
      if (svc) setSelectedService(svc);
    }
    if (tpl.link) setOrderLink(tpl.link);
    if (tpl.quantity) setOrderQuantity(String(tpl.quantity));
    if (tpl.reaction) setSelectedReaction(tpl.reaction);
    if (tpl.drip_feed !== null) setDripFeed(!!tpl.drip_feed);
    if (tpl.drip_feed_runs) setDripRuns(String(tpl.drip_feed_runs));
    if (tpl.drip_feed_interval) setDripInterval(String(tpl.drip_feed_interval));
    if (tpl.comment_text) setCommentText(tpl.comment_text);
    toast({ title: `📋 Đã tải mẫu "${tpl.name}"` });
  };

  const deleteTemplate = async (id: string) => {
    await supabase.from("order_templates").delete().eq("id", id);
    refetchTemplates();
    toast({ title: "Đã xóa mẫu" });
  };

  // If a server is chosen, use its price; else service base price
  const effectivePricePer1000 = selectedServer?.price_per_1000 ?? selectedService?.price_per_1000 ?? 0;
  const pricePerUnit = selectedService ? getDiscountedPrice(effectivePricePer1000) / 1000 : 0;
  const qty = parseInt(orderQuantity) || 0;
  const dripRunsVal = parseInt(dripRuns) || 1;
  const effectiveQty = dripFeed && !bulkMode ? qty * dripRunsVal : qty;
  
  // Parse bulk links to calculate accurate total
  const bulkParsedLines = useMemo(() => {
    if (!bulkMode || !selectedService) return [];
    return bulkLinks.split("\n").filter(l => l.trim()).map(rawLink => {
      let linkQty = qty;
      if (rawLink.includes("|")) {
        const parts = rawLink.split("|");
        const customQty = parseInt(parts[1]?.trim());
        if (!isNaN(customQty) && customQty >= selectedService.min_quantity && customQty <= selectedService.max_quantity) {
          linkQty = customQty;
        }
      }
      return linkQty;
    });
  }, [bulkMode, bulkLinks, qty, selectedService]);
  
  const bulkLineCount = bulkParsedLines.length;
  const bulkTotalQty = bulkParsedLines.reduce((sum, q) => sum + q, 0);
  
  // Calculate subtotal based on mode
  const subtotal = bulkMode 
    ? bulkTotalQty * pricePerUnit 
    : effectiveQty * pricePerUnit;
  
  const vatAmount = vatPercent > 0 ? subtotal * vatPercent / 100 : 0;
  
  // Coupon discount
  const couponDiscount = (() => {
    if (!couponApplied) return 0;
    const base = subtotal + vatAmount;
    if (couponApplied.min_order > 0 && base < couponApplied.min_order) return 0;
    if (couponApplied.type === "percent") {
      const disc = base * couponApplied.value / 100;
      return couponApplied.max_discount > 0 ? Math.min(disc, couponApplied.max_discount) : disc;
    }
    return Math.min(couponApplied.value, base);
  })();
  const totalPrice = subtotal + vatAmount - couponDiscount;
  const handleOrder = async () => {
    if (!selectedService || !orderQuantity) return;
    const qtyVal = parseInt(orderQuantity);
    if (qtyVal < selectedService.min_quantity || qtyVal > selectedService.max_quantity) {
      toast({ title: "Lỗi", description: `Số lượng phải từ ${selectedService.min_quantity} đến ${selectedService.max_quantity}`, variant: "destructive" });
      return;
    }
    const discountedPricePer1000 = getDiscountedPrice(effectivePricePer1000);
    const baseCharge = (qtyVal / 1000) * discountedPricePer1000;
    const finalCharge = totalPrice; // already includes VAT, coupon, drip-feed
    if (finalCharge > (profile?.balance || 0)) {
      toast({ title: "Lỗi", description: "Số dư không đủ", variant: "destructive" });
      return;
    }

    // Build scheduled_at if schedule mode is on
    let scheduledAt: string | null = null;
    if (scheduleMode && scheduledDate) {
      const [hours, minutes] = scheduledTime.split(":").map(Number);
      const dt = new Date(scheduledDate);
      dt.setHours(hours, minutes, 0, 0);
      if (dt <= new Date()) {
        toast({ title: "Lỗi", description: "Thời gian đặt lịch phải ở tương lai", variant: "destructive" });
        return;
      }
      scheduledAt = dt.toISOString();
    }

    if (bulkMode) {
      const links = bulkLinks.split("\n").map(l => l.trim()).filter(Boolean);
      if (links.length === 0) { toast({ title: "Lỗi", description: "Vui lòng nhập ít nhất 1 link/UID", variant: "destructive" }); return; }
      
      // Parse all links with custom quantities first
      const parsedLinks: { link: string; qty: number }[] = [];
      for (const rawLink of links) {
        let link = rawLink; 
        let linkQty = qtyVal;
        if (rawLink.includes("|")) { 
          const parts = rawLink.split("|"); 
          link = parts[0].trim(); 
          const customQty = parseInt(parts[1]?.trim()); 
          if (!isNaN(customQty) && customQty >= selectedService.min_quantity && customQty <= selectedService.max_quantity) {
            linkQty = customQty;
          }
        }
        parsedLinks.push({ link, qty: linkQty });
      }
      
      // Calculate total charge including VAT and coupon
      const totalBaseCharge = parsedLinks.reduce((sum, item) => sum + (item.qty / 1000) * discountedPricePer1000, 0);
      const totalVat = vatPercent > 0 ? totalBaseCharge * vatPercent / 100 : 0;
      
      // Calculate bulk coupon discount
      let bulkCouponDiscount = 0;
      if (couponApplied) {
        const base = totalBaseCharge + totalVat;
        if (couponApplied.min_order <= 0 || base >= couponApplied.min_order) {
          if (couponApplied.type === "percent") {
            const disc = base * couponApplied.value / 100;
            bulkCouponDiscount = couponApplied.max_discount > 0 ? Math.min(disc, couponApplied.max_discount) : disc;
          } else {
            bulkCouponDiscount = Math.min(couponApplied.value, base);
          }
        }
      }
      
      const totalBulkCharge = totalBaseCharge + totalVat - bulkCouponDiscount;
      
      if (totalBulkCharge > (profile?.balance || 0)) { 
        toast({ title: "Lỗi", description: `Tổng chi phí ${formatPrice(totalBulkCharge)} ${currencyLabel} vượt quá số dư (${formatPrice(profile?.balance || 0)} ${currencyLabel})`, variant: "destructive" }); 
        return; 
      }
      
      setOrdering(true); 
      setBulkProcessing(true);
      setSweetAlert({ open: true, type: "loading", title: "Đang xử lý đơn hàng loạt...", description: `Đang tạo ${parsedLinks.length} đơn hàng` });
      let successCount = 0, failCount = 0;
      let totalChargeSuccess = 0;
      
      // Calculate charge per order (distribute VAT and discount proportionally)
      const chargeMultiplier = totalBulkCharge / totalBaseCharge;
      
      for (const item of parsedLinks) {
        const resolvedResult = await autoGetLink(item.link, selectedService);
        const finalLink = resolvedResult.success ? resolvedResult.result : item.link;
        const orderCharge = (item.qty / 1000) * discountedPricePer1000 * chargeMultiplier;
        
        const orderData: any = {
          user_id: profile?.user_id, 
          service_id: selectedService.id,
          ...(selectedServerId ? { service_server_id: selectedServerId } : {}),
          link: finalLink,
          quantity: item.qty, 
          charge: Math.round(orderCharge * 100) / 100, // Round to 2 decimals
          ...(scheduledAt ? { scheduled_at: scheduledAt, status: "scheduled" } : {}),
          ...(dripFeed && dripRunsVal > 1 ? { 
            drip_feed: true, 
            drip_feed_runs: dripRunsVal, 
            drip_feed_interval: parseInt(dripInterval) || 60 
          } : {}),
        };
        if ((selectedService as any).reaction_mode && (selectedService as any).reaction_mode !== "none" && selectedReaction) orderData.reaction = selectedReaction;
        
        const { error, data: newBulkOrder } = await supabase.from("orders").insert(orderData).select("id").single();
        if (error) {
          failCount++;
        } else {
          successCount++;
          totalChargeSuccess += orderCharge;
          // Gửi đơn tự động lên nhà cung cấp
          if (!scheduledAt && selectedService?.order_mode === "auto" && newBulkOrder?.id) {
            supabase.functions.invoke("place-order", { body: { order_id: newBulkOrder.id } });
          }
        }
      }
      
      // Record coupon usage if applicable
      if (successCount > 0 && couponApplied && bulkCouponDiscount > 0) {
        await supabase.from("gift_code_usages").insert({ 
          code_id: couponApplied.id, 
          user_id: user?.id, 
          amount: bulkCouponDiscount 
        });
        await supabase.from("gift_codes").update({ 
          used_count: couponApplied.used_count + 1 
        }).eq("id", couponApplied.id);
      }
      
      const msg = scheduledAt 
        ? `Đã lên lịch ${successCount} đơn - Tổng: ${formatPrice(Math.round(totalChargeSuccess))} ${currencyLabel}` 
        : `Thành công: ${successCount}/${parsedLinks.length} đơn - Tổng: ${formatPrice(Math.round(totalChargeSuccess))} ${currencyLabel}${failCount > 0 ? `, Thất bại: ${failCount}` : ""}`;
      
      setSweetAlert({ 
        open: true, 
        type: failCount === 0 ? "success" : "warning", 
        title: scheduledAt ? "Đặt lịch thành công!" : (failCount === 0 ? "Mua hàng loạt thành công!" : "Hoàn thành một phần"), 
        description: msg 
      });
      
      if (successCount > 0) { 
        setBulkLinks(""); 
        setOrderQuantity(""); 
        setSelectedReaction("like"); 
        setScheduleMode(false); 
        setScheduledDate(undefined);
        setDripFeed(false);
        setDripRuns("1");
        removeCoupon();
        queryClient.invalidateQueries({ queryKey: ["my-orders"] }); 
        queryClient.invalidateQueries({ queryKey: ["profile"] }); 
      }
      setBulkProcessing(false); 
      setOrdering(false);
      return;
    }

    if (!orderLink) { toast({ title: "Lỗi", description: "Vui lòng nhập link", variant: "destructive" }); return; }
    setOrdering(true);
    setSweetAlert({ open: true, type: "loading", title: "Đang đặt đơn...", description: "Vui lòng chờ trong giây lát" });
    const orderData: any = {
      user_id: profile?.user_id, service_id: selectedService.id, link: orderLink, quantity: qtyVal, charge: finalCharge,
      ...(selectedServerId ? { service_server_id: selectedServerId } : {}),
      ...(scheduledAt ? { scheduled_at: scheduledAt, status: "scheduled" } : {}),
      ...(dripFeed ? { drip_feed: true, drip_feed_runs: dripRunsVal, drip_feed_interval: parseInt(dripInterval) || 60 } : {}),
    };
    if ((selectedService as any).reaction_mode && (selectedService as any).reaction_mode !== "none" && selectedReaction) orderData.reaction = selectedReaction;
    const { error, data: newOrder } = await supabase.from("orders").insert(orderData).select("id").single();
    // Record coupon usage
    if (!error && couponApplied) {
      await supabase.from("gift_code_usages").insert({ code_id: couponApplied.id, user_id: user?.id, amount: couponDiscount });
      await supabase.from("gift_codes").update({ used_count: couponApplied.used_count + 1 }).eq("id", couponApplied.id);
    }
    if (error) {
      setSweetAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
    } else {
      // Gửi đơn tự động lên nhà cung cấp (không await để không block UI)
      if (!scheduledAt && selectedService?.order_mode === "auto" && newOrder?.id) {
        supabase.functions.invoke("place-order", { body: { order_id: newOrder.id } });
      }
      setSweetAlert({
        open: true, type: "success",
        title: scheduledAt ? "Đặt lịch thành công!" : "Đặt đơn thành công!",
        description: scheduledAt ? `Đơn sẽ chạy vào ${format(new Date(scheduledAt), "dd/MM/yyyy HH:mm")}` : "Đơn hàng của bạn đang được xử lý",
      });
      setOrderLink(""); setOrderQuantity(""); setOrderNote(""); setSelectedReaction("like"); setScheduleMode(false); setScheduledDate(undefined); removeCoupon(); setDripFeed(false); setDripRuns("1");
      queryClient.invalidateQueries({ queryKey: ["my-orders"] });
    }
    setOrdering(false);
  };

  return (
    <>
    <DashboardLayout>
      <div className="space-y-0 max-w-2xl mx-auto">
        {/* Flash Sale Banner */}
        <div className="mb-4">
          <FlashSaleBanner />
        </div>
        {/* Page title from category */}
        {(currentPlatformName || currentCategoryName) && (
          <p className="text-sm font-medium text-muted-foreground mb-2">
            {currentPlatformName && <span>{currentPlatformName} › </span>}
            {currentCategoryName}
          </p>
        )}

        {/* Tabs */}
        <div className="flex items-center border-b border-border mb-5 overflow-x-auto">
          <button
            onClick={() => setActiveTab("order")}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors -mb-px border-b-2 whitespace-nowrap ${activeTab === "order" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            <ShoppingCart className="h-4 w-4" /> Mua Dịch Vụ
          </button>
          <button
            onClick={() => setActiveTab("mass-order")}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors -mb-px border-b-2 whitespace-nowrap ${activeTab === "mass-order" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            <Copy className="h-4 w-4" /> Mass Order (CSV)
          </button>
          <button
            onClick={() => setActiveTab("history")}
            className={`flex items-center gap-2 px-4 py-3 text-sm font-semibold transition-colors -mb-px border-b-2 whitespace-nowrap ${activeTab === "history" ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            <CalendarIcon className="h-4 w-4" /> Lịch Sử
          </button>
        </div>

        {/* ========== TAB: MUA DỊCH VỤ ========== */}
        {activeTab === "order" && (
          <Card className="border-border/60 shadow-sm animate-fade-in">
            <CardContent className="p-4 sm:p-6 space-y-5">
              {/* Bulk mode toggle */}
              {effectiveBulkEnabled && (
              <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                <Switch checked={bulkMode} onCheckedChange={setBulkMode} />
                <span className="text-sm font-medium text-foreground">Mua nhiều đơn cùng lúc</span>
              </div>
              )}

              {/* Link input */}
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold text-foreground">ID hoặc link bài viết cần chạy</Label>
                {bulkMode ? (
                  <>
                    <Textarea value={bulkLinks} onChange={(e) => setBulkLinks(e.target.value)}
                      placeholder={"Mỗi UID/link 1 hàng\nHoặc format: {Link/UID} | {số lượng}\nVD: 12345 | 30"}
                      rows={5} className="resize-none font-mono text-sm" />
                    <p className="text-xs text-primary font-medium">Nhập theo định dạng {"{Link/UID}"} | {"{số lượng}"}</p>
                    <p className="text-sm text-foreground">Tổng: <span className="font-bold text-primary">{bulkLineCount}</span> đơn hàng</p>
                  </>
                ) : (
                  <div className="relative">
                    <Input value={orderLink} onChange={(e) => { setOrderLink(e.target.value); setGetlinkResult(null); }}
                      onBlur={handleLinkBlur} placeholder="Hãy nhập đúng link, sai không hoàn tiền" maxLength={500}
                      className={cn("h-11 pr-10 transition-all duration-300", gettingLink && "border-primary/50 shadow-[0_0_0_2px_hsl(var(--primary)/0.15)]")} />
                    {/* Loading / Success / Error indicator inside input */}
                    {gettingLink && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                        <div className="flex gap-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:0ms]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:150ms]" />
                          <span className="w-1.5 h-1.5 rounded-full bg-primary animate-bounce [animation-delay:300ms]" />
                        </div>
                      </div>
                    )}
                    {!gettingLink && getlinkResult?.type === "success" && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <CheckCircle className="h-4.5 w-4.5 text-emerald-500 animate-in zoom-in-50 duration-300" />
                      </div>
                    )}
                    {!gettingLink && getlinkResult?.type === "error" && (
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        <XCircle className="h-4.5 w-4.5 text-destructive animate-in zoom-in-50 duration-300" />
                      </div>
                    )}
                  </div>
                )}

                {/* Auto GetLink status banner - removed per user request */}

                {/* GetLink processing status */}
                {gettingLink && (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-primary/5 border border-primary/20 animate-in slide-in-from-top-1 duration-200">
                    <Loader2 className="h-3.5 w-3.5 text-primary animate-spin" />
                    <span className="text-[11px] font-medium text-primary">
                      {getlinkResult?.platform === "facebook" ? "🔍 Đang trích xuất Facebook UID..." : getlinkResult?.platform === "tiktok" ? "🔍 Đang lấy thông tin TikTok..." : "🔍 Đang xử lý..."}
                    </span>
                  </div>
                )}

                {/* GetLink result */}
                {!gettingLink && getlinkResult && !bulkMode && (
                  <div className={cn(
                    "flex items-center gap-2 p-2 rounded-lg border animate-in slide-in-from-top-1 duration-200",
                    getlinkResult.type === "success" ? "bg-emerald-500/5 border-emerald-500/20" : "bg-destructive/5 border-destructive/20"
                  )}>
                    {getlinkResult.type === "success" ? (
                      <CheckCircle className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
                    )}
                    <span className={cn("text-[11px] font-medium", getlinkResult.type === "success" ? "text-emerald-600" : "text-destructive")}>
                      {getlinkResult.type === "success" ? `✅ ${getlinkResult.message}` : `❌ ${getlinkResult.message}`}
                    </span>
                    {getlinkResult.platform && (
                      <Badge variant="outline" className={cn("text-[9px] h-4 px-1.5 ml-auto shrink-0", getlinkResult.platform === "facebook" ? "border-blue-500/30 text-blue-600" : "border-pink-500/30 text-pink-600")}>
                        {getlinkResult.platform === "facebook" ? "FB" : "TikTok"}
                      </Badge>
                    )}
                  </div>
                )}
              </div>

              {/* Server selection */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold text-foreground">Chọn server</Label>
                  {filteredServices.length > 1 && (
                    <span className="text-[10px] text-muted-foreground">{filteredServices.length} máy chủ</span>
                  )}
                </div>
                <div className="space-y-1">
                  {filteredServices.map((svc: any, idx: number) => {
                    const isSelected = selectedService?.id === svc.id;
                    const isBest = getBestService(filteredServices)?.id === svc.id;
                    const status = svc.server_status || "active";
                    const statusColor = svc.server_status_color;
                    const isDisabled = status === "stopped" || status === "offline" || status === "maintenance";
                    const statusLabels: Record<string, string> = {
                      active: "Hoạt động", maintenance: "Bảo trì", slow: "Chậm",
                      fast: "⚡ Nhanh", stopped: "Ngưng", offline: "Offline",
                    };
                    const defaultColors: Record<string, string> = {
                      active: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
                      maintenance: "bg-yellow-500/15 text-yellow-600 dark:text-yellow-400 border-yellow-500/30",
                      slow: "bg-orange-500/15 text-orange-600 dark:text-orange-400 border-orange-500/30",
                      fast: "bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/30",
                      stopped: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
                      offline: "bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/30",
                    };
                    return (
                      <div key={svc.id} className="group">
                        <button type="button" onClick={() => !isDisabled && selectService(svc)}
                          disabled={isDisabled}
                          className={cn(
                            "w-full text-left py-2.5 px-3 transition-all duration-200 rounded-lg relative",
                            isSelected ? "bg-gradient-to-r from-primary/15 to-primary/5 ring-1 ring-primary/30 shadow-sm shadow-primary/10" : "hover:bg-gradient-to-r hover:from-primary/8 hover:to-primary/2 hover:shadow-sm hover:shadow-primary/5",
                            isDisabled && "opacity-50 cursor-not-allowed"
                          )}>
                          <div className="flex items-center gap-2">
                            <div className={cn(
                              "w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 transition-all duration-200 group-hover:scale-110",
                              isSelected ? "border-primary bg-primary shadow-md shadow-primary/30" : "border-muted-foreground/40 group-hover:border-primary/60"
                            )}>
                              {isSelected && <div className="w-2 h-2 rounded-full bg-primary-foreground animate-pulse" />}
                            </div>
                            <div className="flex-1 min-w-0 flex items-center gap-1.5">
                              <span className={cn("text-[13px] leading-snug truncate transition-colors", isSelected ? "font-semibold text-primary" : "font-medium group-hover:text-primary/80")} style={!isSelected && svc.name_color ? { color: svc.name_color } : {}}>
                                Server {idx + 1}: {svc.name}
                              </span>
                              {isBest && filteredServices.length > 1 && (
                                <Badge className="text-[9px] h-4 px-1.5 bg-primary/10 text-primary border-primary/20 border shadow-none shrink-0">
                                  ★ Đề xuất
                                </Badge>
                              )}
                            </div>
                            <span className="text-[13px] font-bold text-destructive whitespace-nowrap">{formatPrice(pricingMode === "per_1" ? getDiscountedPrice(svc.price_per_1000) / 1000 : getDiscountedPrice(svc.price_per_1000))} {currencyLabel}{pricingMode === "per_1" ? "/1" : "/1000"}</span>
                          </div>
                          <div className="ml-[26px] mt-1 flex items-center gap-2">
                            <Badge
                              className={cn("text-[10px] h-[18px] px-2 font-medium shadow-none border", !statusColor ? defaultColors[status] || defaultColors.active : "")}
                              style={statusColor ? { backgroundColor: `${statusColor}20`, color: statusColor, borderColor: `${statusColor}50` } : undefined}
                            >
                              {statusLabels[status] || status}
                            </Badge>
                            {svc.avg_completion_time > 0 && (
                              <span className="text-[10px] text-muted-foreground">~{svc.avg_completion_time < 60 ? `${svc.avg_completion_time}s` : `${Math.round(svc.avg_completion_time / 60)}m`}</span>
                            )}
                          </div>
                        </button>
                        {isSelected && (svc.description || svc.provider_service_id) && (
                          <div className="mt-1 ml-[34px] mr-3 mb-2 py-3 px-3.5 rounded-lg bg-muted/50 border-l-[3px] border-primary/40 animate-fade-in space-y-1.5">
                            {svc.provider_service_id && (
                              <span className="inline-block text-xs font-bold text-destructive">ID: {svc.provider_service_id}</span>
                            )}
                            {svc.description && (() => {
                              const descText = htmlToText(svc.description);
                              return descText ? (
                                <p className="text-[12.5px] text-muted-foreground whitespace-pre-line leading-relaxed">- {descText}</p>
                              ) : null;
                            })()}
                            <p className="text-[12.5px] text-muted-foreground font-medium">
                              Tối thiểu/Tối đa: {svc.min_quantity.toLocaleString()}/{svc.max_quantity.toLocaleString()}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {filteredServices.length === 0 && (
                    <p className="text-sm text-muted-foreground text-center py-6">Chọn nhóm dịch vụ từ menu bên trái</p>
                  )}
                </div>
              </div>

              {/* Reactions */}
              {/* Reactions - based on reaction_mode */}
              {selectedService && (() => {
                const mode = (selectedService as any).reaction_mode || (selectedService.enable_reactions ? "multi" : "none");
                if (mode === "none") return null;
                if (mode === "single") {
                  return <FacebookReactions value={selectedReaction} onChange={setSelectedReaction} />;
                }
                return <FacebookReactions value={selectedReaction} onChange={setSelectedReaction} multiSelect />;
              })()}

              {/* Server Selector (multi-server) */}
              {selectedService && (
                <ServerSelector
                  serviceId={selectedService.id}
                  servicePrice={selectedService.price_per_1000}
                  selectedId={selectedServerId}
                  onChange={(id, srv) => { setSelectedServerId(id); setSelectedServer(srv); }}
                  formatPrice={formatPrice}
                  currencyLabel={currencyLabel}
                  pricingMode={pricingMode}
                />
              )}

              {/* Quantity */}
              {selectedService && (
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold text-foreground">Số lượng</Label>
                  <Input type="number" value={orderQuantity} onChange={(e) => setOrderQuantity(e.target.value)}
                    min={selectedService.min_quantity} max={selectedService.max_quantity}
                    placeholder={`${selectedService.min_quantity} - ${selectedService.max_quantity}`} className="h-11" />
                </div>
              )}

              {/* Price per unit */}
              {selectedService && (
                <div className="space-y-1.5">
                  <Label className="text-sm font-semibold text-foreground">
                    {pricingMode === "per_1" ? "Giá / 1 lượt" : "Giá / 1.000 lượt"}
                  </Label>
                  <Input value={`${formatPrice(pricingMode === "per_1" ? pricePerUnit : getDiscountedPrice(selectedService.price_per_1000))} ${currencyLabel}`} readOnly className="h-11 bg-muted/30 font-semibold" />
                </div>
              )}

              {/* Drip-feed */}
              {selectedService && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <Switch checked={dripFeed} onCheckedChange={setDripFeed} />
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-foreground">🔄 Drip-feed (Nhỏ gi���t)</span>
                    </div>
                  </div>
                  {dripFeed && (
                    <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
                      <p className="text-xs text-muted-foreground">Chia đơn thành nhiều lần chạy tự động theo khoảng thời gian:</p>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Số lần chạy</Label>
                          <Input type="number" min={2} max={100} value={dripRuns} onChange={e => setDripRuns(e.target.value)} className="h-9" placeholder="VD: 5" />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Khoảng cách (phút)</Label>
                          <Input type="number" min={1} max={1440} value={dripInterval} onChange={e => setDripInterval(e.target.value)} className="h-9" placeholder="VD: 60" />
                        </div>
                      </div>
                      <p className="text-xs text-primary font-medium">
                        📌 {qty} x {dripRunsVal} lần = <strong>{effectiveQty.toLocaleString()}</strong> tổng SL, mỗi {dripInterval} phút
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* Coupon Code */}
              {selectedService && (
                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-foreground">🎟️ Mã giảm giá</Label>
                  {couponApplied ? (
                    <div className="flex items-center gap-2 p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
                      <CheckCircle className="h-4 w-4 text-emerald-500 shrink-0" />
                      <span className="text-sm font-medium text-emerald-600 dark:text-emerald-400 flex-1">
                        {couponApplied.code} — Giảm {couponApplied.type === "percent" ? `${couponApplied.value}%` : `${formatPrice(couponApplied.value)} ${currencyLabel}`}
                      </span>
                      <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground" onClick={removeCoupon}>Xóa</Button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <Input value={couponCode} onChange={e => { setCouponCode(e.target.value.toUpperCase()); setCouponError(""); }}
                        placeholder="Nhập mã giảm giá" className="h-10 flex-1 uppercase" maxLength={30} />
                      <Button variant="outline" className="h-10 px-4" onClick={applyCoupon} disabled={couponLoading || !couponCode.trim()}>
                        {couponLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Áp dụng"}
                      </Button>
                    </div>
                  )}
                  {couponError && <p className="text-xs text-destructive">{couponError}</p>}
                </div>
              )}

              {/* Total summary */}
              {selectedService && (
                <div className="rounded-xl bg-muted/40 border border-border/60 p-4 space-y-2.5">
                  {/* Bulk mode summary */}
                  {bulkMode && bulkLineCount > 0 && (
                    <div className="flex items-center justify-between text-xs text-primary">
                      <span>📦 Số đơn hàng:</span>
                      <span className="font-semibold">{bulkLineCount} đơn × {bulkTotalQty.toLocaleString()} SL tổng</span>
                    </div>
                  )}
                  {vatPercent > 0 && (
                    <>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Tạm tính:</span>
                        <span>{formatPrice(subtotal)} {currencyLabel}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>VAT ({vatPercent}%):</span>
                        <span>+{formatPrice(vatAmount)} {currencyLabel}</span>
                      </div>
                    </>
                  )}
                  {couponDiscount > 0 && (
                    <div className="flex items-center justify-between text-xs text-emerald-600 dark:text-emerald-400">
                      <span>🎟️ Giảm giá:</span>
                      <span>-{formatPrice(couponDiscount)} {currencyLabel}</span>
                    </div>
                  )}
                  {dripFeed && dripRunsVal > 1 && !bulkMode && (
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>Drip-feed ({dripRunsVal} lần):</span>
                      <span>{qty} × {dripRunsVal} = {effectiveQty.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground font-medium">Tổng tiền{bulkMode && bulkLineCount > 0 ? ` (${bulkLineCount} đơn)` : ""}:</span>
                    <span className="font-bold text-lg text-primary">{formatPrice(totalPrice)} {currencyLabel}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Số dư hiện tại:</span>
                    <span className={`font-semibold ${totalPrice > (profile?.balance || 0) ? "text-destructive" : "text-foreground"}`}>{formatPrice(profile?.balance || 0)} {currencyLabel}</span>
                  </div>
                  {totalPrice > (profile?.balance || 0) && totalPrice > 0 && (
                    <div className="flex items-center gap-1.5 text-xs text-destructive font-medium bg-destructive/10 rounded-lg px-3 py-2">
                      <span>⚠️</span>
                      <span>Số dư không đủ. <Link to="/deposit" className="underline font-bold">Nạp tiền ngay</Link></span>
                    </div>
                  )}
                </div>
              )}

              {/* Comment Box for comment services */}
              {selectedService && isCommentService(selectedService) && showCommentBox && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                      <MessageSquare className="h-4 w-4 text-primary" />
                      Nội dung bình luận
                    </Label>
                    {aiCommentEnabled && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 gap-1.5 text-xs text-primary hover:text-primary hover:bg-primary/10"
                        onClick={() => { setAiCommentOpen(true); setAiComments([]); }}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Tạo bằng AI
                      </Button>
                    )}
                  </div>
                  <div className="relative">
                    <Textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Nhập nội dung bình luận, mỗi dòng 1 bình luận..."
                      rows={5}
                      className="resize-none font-mono text-sm border-primary/20 focus:border-primary/40"
                    />
                    {commentText.trim() && (
                      <div className="absolute bottom-2 right-2 flex items-center gap-1.5">
                        <Badge variant="secondary" className="text-[10px] h-5 px-1.5 font-medium">
                          {commentText.split("\n").filter(l => l.trim()).length} bình luận
                        </Badge>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-5 w-5 p-0 text-muted-foreground hover:text-destructive"
                          onClick={() => setCommentText("")}
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    )}
                  </div>
                  {commentText.trim() && (
                    <div className="rounded-lg border border-primary/15 bg-primary/5 p-3 space-y-1.5">
                      <p className="text-[11px] font-medium text-primary flex items-center gap-1.5">
                        <CheckCircle className="h-3 w-3" />
                        Xem trước ({commentText.split("\n").filter(l => l.trim()).length} bình luận)
                      </p>
                      <div className="max-h-[120px] overflow-y-auto space-y-1">
                        {commentText.split("\n").filter(l => l.trim()).slice(0, 10).map((line, i) => (
                          <div key={i} className="flex items-start gap-2 text-xs text-foreground">
                            <span className="text-[10px] font-mono text-muted-foreground mt-0.5 shrink-0 w-4 text-right">{i + 1}.</span>
                            <p className="flex-1 leading-relaxed">{line}</p>
                          </div>
                        ))}
                        {commentText.split("\n").filter(l => l.trim()).length > 10 && (
                          <p className="text-[10px] text-muted-foreground italic pl-6">...và {commentText.split("\n").filter(l => l.trim()).length - 10} bình luận khác</p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Note */}
              <div className="space-y-1.5">
                <Label className="text-sm font-semibold text-foreground">Ghi chú</Label>
                <Textarea value={orderNote} onChange={(e) => setOrderNote(e.target.value)} placeholder="Tuỳ chọn" rows={2} className="resize-none" />
              </div>

              {/* Schedule order */}
              {scheduleOrderEnabled && selectedService && (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50">
                    <Switch checked={scheduleMode} onCheckedChange={(v) => { setScheduleMode(v); if (!v) { setScheduledDate(undefined); } }} />
                    <div className="flex items-center gap-2">
                      <CalendarIcon className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium text-foreground">Đặt lịch đơn hàng</span>
                    </div>
                  </div>
                  {scheduleMode && (
                    <div className="p-4 rounded-xl border border-primary/20 bg-primary/5 space-y-3">
                      <p className="text-xs text-muted-foreground">Chọn ngày và giờ bạn muốn đơn hàng được xử lý:</p>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button variant="outline" className={cn("justify-start text-left font-normal flex-1", !scheduledDate && "text-muted-foreground")}>
                              <CalendarIcon className="mr-2 h-4 w-4" />
                              {scheduledDate ? format(scheduledDate, "dd/MM/yyyy") : "Chọn ngày"}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                            <Calendar
                              mode="single"
                              selected={scheduledDate}
                              onSelect={setScheduledDate}
                              disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                              initialFocus
                              className={cn("p-3 pointer-events-auto")}
                            />
                          </PopoverContent>
                        </Popover>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          <Input
                            type="time"
                            value={scheduledTime}
                            onChange={(e) => setScheduledTime(e.target.value)}
                            className="w-32"
                          />
                        </div>
                      </div>
                      {scheduledDate && (
                        <p className="text-xs text-primary font-medium">
                          ⏰ Đơn sẽ chạy vào: {format(scheduledDate, "dd/MM/yyyy")} lúc {scheduledTime}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Order Templates */}
              {selectedService && (
                <div className="space-y-3">
                  {/* Load template */}
                  {orderTemplates.length > 0 && (
                    <div className="space-y-2">
                      <Label className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Bookmark className="h-4 w-4 text-primary" />
                        Mẫu đơn hàng đã lưu
                      </Label>
                      <div className="grid gap-2 max-h-[180px] overflow-y-auto pr-1">
                        {orderTemplates.map((tpl: any) => (
                          <div key={tpl.id} className="flex items-center gap-2 p-2.5 rounded-lg bg-muted/40 border border-border/50 hover:bg-muted/60 transition-colors group">
                            <button
                              type="button"
                              onClick={() => loadTemplate(tpl)}
                              className="flex-1 text-left min-w-0"
                            >
                              <p className="text-sm font-medium text-foreground truncate">{tpl.name}</p>
                              <p className="text-[11px] text-muted-foreground truncate">
                                {tpl.services?.name || "Dịch vụ đã xóa"} • SL: {tpl.quantity}
                                {tpl.link ? ` • ${tpl.link.substring(0, 30)}...` : ""}
                              </p>
                            </button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 w-7 p-0 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive shrink-0"
                              onClick={() => deleteTemplate(tpl.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Save template */}
                  {showSaveTemplate ? (
                    <div className="flex gap-2 animate-in slide-in-from-top-1 duration-200">
                      <Input
                        value={templateName}
                        onChange={(e) => setTemplateName(e.target.value)}
                        placeholder="Tên mẫu (VD: Like FB 1000)"
                        className="h-10 flex-1"
                        maxLength={50}
                        onKeyDown={(e) => e.key === "Enter" && saveTemplate()}
                      />
                      <Button variant="default" size="sm" className="h-10 px-4" onClick={saveTemplate} disabled={savingTemplate || !templateName.trim()}>
                        {savingTemplate ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lưu"}
                      </Button>
                      <Button variant="ghost" size="sm" className="h-10 px-3" onClick={() => { setShowSaveTemplate(false); setTemplateName(""); }}>
                        <XCircle className="h-4 w-4" />
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="outline"
                      className="w-full h-10 gap-2 text-sm border-dashed"
                      onClick={() => setShowSaveTemplate(true)}
                    >
                      <BookmarkPlus className="h-4 w-4" />
                      Lưu làm mẫu đơn hàng
                    </Button>
                  )}
                </div>
              )}

              {/* Buy button */}
              <Button className="w-full font-bold text-base h-12 rounded-xl shadow-md"
                disabled={ordering || !orderQuantity || !selectedService || totalPrice > (profile?.balance || 0) || (!bulkMode && !orderLink) || (bulkMode && bulkLineCount === 0) || (scheduleMode && !scheduledDate)}
                onClick={handleOrder}>
                {ordering ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" />{bulkProcessing ? `Đang xử lý ${bulkLineCount} đơn...` : "Đang xử lý..."}</>
                ) : scheduleMode ? (
                  <><CalendarIcon className="h-5 w-5 mr-2" />Đặt lịch{qty > 0 ? ` - ${formatPrice(totalPrice)} ${currencyLabel}` : ""}</>
                ) : (
                  <><ShoppingCart className="h-5 w-5 mr-2" />{bulkMode ? `Mua ${bulkLineCount} đơn - ${formatPrice(totalPrice)} ${currencyLabel}` : `Mua ngay${qty > 0 ? ` - ${formatPrice(totalPrice)} ${currencyLabel}` : ""}`}</>
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* ========== TAB: MASS ORDER CSV ========== */}
        {activeTab === "mass-order" && (
          <Card className="border-border/60 shadow-sm animate-fade-in">
            <CardContent className="p-4 sm:p-6 space-y-5">
              <div>
                <h3 className="text-lg font-bold mb-1">Mass Order từ CSV/TXT</h3>
                <p className="text-sm text-muted-foreground">Upload file hoặc dán nội dung theo định dạng: <code className="bg-muted px-1.5 py-0.5 rounded text-xs">service_id|link|quantity</code> (mỗi dòng 1 đơn)</p>
              </div>

              {/* File upload */}
              <div className="flex gap-2">
                <Button variant="outline" className="gap-2" onClick={() => {
                  const input = document.createElement("input");
                  input.type = "file";
                  input.accept = ".csv,.txt";
                  input.onchange = (e: any) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = (ev) => {
                      const text = ev.target?.result as string;
                      setCsvContent(text);
                      parseCsvContent(text);
                    };
                    reader.readAsText(file);
                  };
                  input.click();
                }}>
                  <Copy className="h-4 w-4" /> Upload File CSV/TXT
                </Button>
                <Button variant="ghost" size="sm" onClick={() => {
                  const sample = "service_id|https://facebook.com/post/123|1000\nservice_id|https://instagram.com/p/abc|500";
                  setCsvContent(sample);
                  toast({ title: "Đã thêm mẫu, hãy thay service_id bằng ID thực" });
                }}>Mẫu</Button>
              </div>

              {/* Text area */}
              <Textarea
                value={csvContent}
                onChange={(e) => {
                  setCsvContent(e.target.value);
                  parseCsvContent(e.target.value);
                }}
                placeholder={"service_id|link|quantity\nVD: abc123-def|https://fb.com/post/1|1000\nabc123-def|https://fb.com/post/2|500"}
                rows={8}
                className="font-mono text-xs"
              />

              {/* Parse results */}
              {csvParsed.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Badge variant="secondary" className="gap-1">
                      <CheckCircle className="h-3 w-3" /> {csvParsed.length} đơn hợp lệ
                    </Badge>
                    <span className="text-sm text-muted-foreground">
                      Tổng cộng: {csvParsed.reduce((s, r) => s + r.quantity, 0).toLocaleString()} units
                    </span>
                  </div>

                  {/* Preview table */}
                  <div className="border rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="text-xs w-8">#</TableHead>
                          <TableHead className="text-xs">Service</TableHead>
                          <TableHead className="text-xs">Link</TableHead>
                          <TableHead className="text-xs text-right">SL</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {csvParsed.slice(0, 20).map((row, i) => {
                          const svc = services?.find((s: any) => s.id === row.service_id);
                          return (
                            <TableRow key={i} className="text-xs">
                              <TableCell>{i + 1}</TableCell>
                              <TableCell className="truncate max-w-[120px]">{svc?.name || row.service_id.slice(0, 8)}</TableCell>
                              <TableCell className="truncate max-w-[180px]">{row.link}</TableCell>
                              <TableCell className="text-right">{row.quantity.toLocaleString()}</TableCell>
                            </TableRow>
                          );
                        })}
                        {csvParsed.length > 20 && (
                          <TableRow><TableCell colSpan={4} className="text-center text-xs text-muted-foreground">... và {csvParsed.length - 20} đơn khác</TableCell></TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {/* CSV Results */}
              {csvResults && (
                <div className="flex gap-3">
                  <Badge variant="default" className="gap-1"><CheckCircle className="h-3 w-3" /> Thành công: {csvResults.success}</Badge>
                  {csvResults.fail > 0 && <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" /> Thất bại: {csvResults.fail}</Badge>}
                </div>
              )}

              {/* Submit */}
              <Button
                className="w-full font-bold text-base h-12 rounded-xl shadow-md"
                disabled={csvProcessing || csvParsed.length === 0}
                onClick={handleCsvMassOrder}
              >
                {csvProcessing ? (
                  <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Đang xử lý...</>
                ) : (
                  <><ShoppingCart className="h-5 w-5 mr-2" /> Đặt {csvParsed.length} đơn hàng</>
                )}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* ========== TAB: LỊCH SỬ ========== */}
        {activeTab === "history" && (
          <div className="space-y-4 animate-fade-in">
            {/* Toolbar */}
            <div className="space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <label className="flex items-center gap-2 text-sm font-medium text-primary cursor-pointer">
                  <Checkbox
                    checked={paginatedOrders.length > 0 && historySelected.size === paginatedOrders.length}
                    onCheckedChange={toggleHistoryAll}
                  />
                  Chọn toàn bộ
                </label>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5">
                      Hành động <ChevronDown className="h-3.5 w-3.5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onClick={() => copyHistoryField("stt")}>
                      <ClipboardCopy className="h-4 w-4 mr-2" /> Sao chép STT
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => copyHistoryField("uid")}>
                      <ClipboardCopy className="h-4 w-4 mr-2" /> Sao chép UID
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Tìm kiếm"
                  value={historySearch}
                  onChange={(e) => { setHistorySearch(e.target.value); setHistoryPage(1); }}
                  className="pl-9"
                />
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Lọc theo</span>
                  <Select value={historyStatus} onValueChange={(v) => { setHistoryStatus(v); setHistoryPage(1); }}>
                    <SelectTrigger className="w-[180px] h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Trạng thái: All</SelectItem>
                      <SelectItem value="processing">Đang xử lý</SelectItem>
                      <SelectItem value="pending">Đang chạy</SelectItem>
                      <SelectItem value="completed">Đã xong</SelectItem>
                      <SelectItem value="cancelled">Đã hủy bởi admin</SelectItem>
                      <SelectItem value="partial">Đã hoàn tiền</SelectItem>
                      <SelectItem value="scheduled">Cần check</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">Xem</span>
                  <Select value={String(historyPerPage)} onValueChange={(v) => { setHistoryPerPage(Number(v)); setHistoryPage(1); }}>
                    <SelectTrigger className="w-[80px] h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="10">10</SelectItem>
                      <SelectItem value="25">25</SelectItem>
                      <SelectItem value="50">50</SelectItem>
                      <SelectItem value="100">100</SelectItem>
                    </SelectContent>
                  </Select>
                  <span className="text-sm text-muted-foreground">mục</span>
                </div>
              </div>
            </div>

            {/* Table */}
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[80px]">
                        <button className="flex items-center gap-1" onClick={() => setHistorySortDir(d => d === "desc" ? "asc" : "desc")}>
                          STT <ArrowUpDown className="h-3 w-3" />
                        </button>
                      </TableHead>
                      <TableHead>Hành Động</TableHead>
                      <TableHead>Uid</TableHead>
                      <TableHead>Server</TableHead>
                      <TableHead className="min-w-[120px]">Nội dung</TableHead>
                      <TableHead>Ghi chú</TableHead>
                      <TableHead>Admin Note</TableHead>
                      <TableHead className="text-right">Số lượng</TableHead>
                      <TableHead className="text-right">Bắt đầu</TableHead>
                      <TableHead className="text-right">Đã chạy</TableHead>
                      <TableHead className="text-right">Số Tiền</TableHead>
                      <TableHead>Thời Gian</TableHead>
                      <TableHead>Trạng thái</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginatedOrders.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={13} className="text-center py-12 text-muted-foreground">
                          <ShoppingCart className="h-8 w-8 mx-auto mb-2 opacity-30" />
                          <p className="text-sm">Không có đơn hàng nào</p>
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedOrders.map((order: any) => {
                        const globalIdx = filteredOrders.indexOf(order) + 1;
                        const st = statusMap[order.status] || { label: order.status, variant: "secondary" as const, icon: Clock };
                        const ran = order.quantity - (order.remains ?? 0);
                        const progressPct = order.quantity > 0 && order.remains !== null && order.remains !== undefined
                          ? Math.min(100, Math.round(((order.quantity - order.remains) / order.quantity) * 100))
                          : (order.status === "completed" ? 100 : null);
                        return (
                          <TableRow key={order.id} className={historySelected.has(order.id) ? "bg-primary/5" : ""}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Checkbox
                                  checked={historySelected.has(order.id)}
                                  onCheckedChange={() => toggleHistorySelect(order.id)}
                                />
                                <span className="text-sm font-mono">{globalIdx}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground">—</TableCell>
                            <TableCell>
                              <button
                                className="flex items-center gap-1 text-xs text-primary hover:underline font-mono"
                                onClick={() => { navigator.clipboard.writeText(order.link || ""); toast({ title: "Đã sao chép" }); }}
                              >
                                <ClipboardCopy className="h-3 w-3" />
                                <span className="max-w-[120px] truncate">{order.link || "—"}</span>
                              </button>
                            </TableCell>
                            <TableCell className="text-xs max-w-[150px] truncate">{order.services?.name || "—"}</TableCell>
                            <TableCell className="text-xs max-w-[120px] truncate">{order.reaction || "—"}</TableCell>
                            <TableCell className="text-xs max-w-[100px] truncate">{order.admin_note ? "" : "—"}</TableCell>
                            <TableCell className="text-xs max-w-[100px] truncate">{order.admin_note || "—"}</TableCell>
                            <TableCell className="text-right text-sm font-medium">{order.quantity?.toLocaleString()}</TableCell>
                            <TableCell className="text-right text-sm">{order.start_count ?? "—"}</TableCell>
                            <TableCell className="text-right text-sm">
                              <div className="flex flex-col items-end gap-0.5">
                                <span>{ran >= 0 && order.remains !== null && order.remains !== undefined ? ran.toLocaleString() : "—"}</span>
                                {progressPct !== null && (
                                  <div className="w-14 h-1.5 rounded-full bg-muted overflow-hidden">
                                    <div
                                      className={cn(
                                        "h-full rounded-full transition-all duration-500",
                                        progressPct >= 100 ? "bg-emerald-500" : progressPct > 50 ? "bg-primary" : "bg-yellow-500"
                                      )}
                                      style={{ width: `${progressPct}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-right text-sm font-semibold text-primary">{formatPrice(order.charge)} {currencyLabel}</TableCell>
                            <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                              {new Date(order.created_at).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" })}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-col items-start gap-0.5">
                                <Badge variant={st.variant} className="text-[10px] whitespace-nowrap">{st.label}</Badge>
                                {progressPct !== null && progressPct < 100 && order.status === "processing" && (
                                  <span className="text-[9px] text-muted-foreground font-medium">{progressPct}%</span>
                                )}
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>

            {/* Pagination */}
            {historyTotalPages > 1 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">
                  Hiển thị {(historyPage - 1) * historyPerPage + 1}–{Math.min(historyPage * historyPerPage, filteredOrders.length)} / {filteredOrders.length}
                </span>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="sm" disabled={historyPage <= 1} onClick={() => setHistoryPage(p => p - 1)}>←</Button>
                  <span className="px-2 font-medium">{historyPage} / {historyTotalPages}</span>
                  <Button variant="outline" size="sm" disabled={historyPage >= historyTotalPages} onClick={() => setHistoryPage(p => p + 1)}>→</Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
    <SweetAlert
      open={sweetAlert.open}
      type={sweetAlert.type}
      title={sweetAlert.title}
      description={sweetAlert.description}
      onClose={() => setSweetAlert(s => ({ ...s, open: false }))}
    />

    {/* AI Comment Dialog */}
    <Dialog open={aiCommentOpen} onOpenChange={setAiCommentOpen}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" />
            Tạo bình luận bằng AI
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 flex-1 overflow-hidden flex flex-col">
          {/* Topic */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Chủ đề / Nội dung bài viết</Label>
            <Textarea
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
              placeholder="VD: Bài viết bán quần áo thời trang nữ, giá rẻ, chất lượng tốt..."
              rows={3}
              className="resize-none"
            />
          </div>

          {/* Options row */}
          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Số lượng</Label>
              <Input
                type="number"
                min={1}
                max={50}
                value={aiCount}
                onChange={(e) => setAiCount(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Phong cách</Label>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                value={aiStyle}
                onChange={(e) => setAiStyle(e.target.value)}
              >
                <option value="natural">Tự nhiên</option>
                <option value="positive">Tích cực</option>
                <option value="question">Câu hỏi</option>
                <option value="funny">Hài hước</option>
                <option value="short">Ngắn gọn</option>
                <option value="detailed">Chi tiết</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Ngôn ngữ</Label>
              <select
                className="w-full h-9 rounded-md border border-input bg-background px-2 text-sm"
                value={aiLanguage}
                onChange={(e) => setAiLanguage(e.target.value)}
              >
                <option value="vi">Tiếng Việt</option>
                <option value="en">English</option>
                <option value="mixed">Việt + Anh</option>
              </select>
            </div>
          </div>

          {/* Generate button */}
          <Button onClick={handleGenerateComments} disabled={aiGenerating || !aiTopic.trim()} className="w-full gap-2">
            {aiGenerating ? (
              <><Loader2 className="h-4 w-4 animate-spin" /> Đang tạo bình luận...</>
            ) : (
              <><Sparkles className="h-4 w-4" /> Tạo bình luận</>
            )}
          </Button>

          {/* Results */}
          {aiComments.length > 0 && (
            <div className="flex-1 overflow-hidden flex flex-col">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm font-medium text-foreground">{aiComments.length} bình luận đã tạo:</p>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={copyAllComments}>
                    <Copy className="h-3 w-3" /> Copy
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => { setAiComments([]); }}>
                    <RotateCcw className="h-3 w-3" /> Xóa
                  </Button>
                </div>
              </div>
              <ScrollArea className="flex-1 max-h-[200px] rounded-lg border bg-muted/20 p-1">
                <div className="space-y-1 p-2">
                  {aiComments.map((cmt, i) => (
                    <div key={i} className="flex items-start gap-2 p-2 rounded-md bg-background border text-sm group">
                      <span className="text-[10px] font-mono text-muted-foreground mt-0.5 shrink-0">{i + 1}.</span>
                      <p className="flex-1 text-foreground text-[13px] leading-relaxed">{cmt}</p>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                        onClick={() => setAiComments(prev => prev.filter((_, j) => j !== i))}
                      >
                        <Trash2 className="h-3 w-3 text-muted-foreground" />
                      </Button>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}
        </div>
        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button variant="outline" onClick={() => setAiCommentOpen(false)}>Đóng</Button>
          {aiComments.length > 0 && (
            <Button onClick={useAiComments} className="gap-2">
              <CheckCircle className="h-4 w-4" /> Sử dụng {aiComments.length} bình luận
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
    </>
  );
}

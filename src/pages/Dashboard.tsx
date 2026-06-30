import { useAuth } from "@/contexts/AuthContext";
import { safeHtml } from "@/lib/sanitize";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import {
  Wallet, TrendingUp, Star, Megaphone, Send,
  CreditCard, Headphones, Globe, ChevronDown, ChevronRight,
  MessageCircle, CheckCircle, Crown, Gift, Coins, ArrowRight, Bell,
  Package, Clock, ShoppingBag, Zap
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { cn } from "@/lib/utils";
import { useState } from "react";

export default function Dashboard() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [showImportantOnly, setShowImportantOnly] = useState(false);
  const [faqExpanded, setFaqExpanded] = useState(false);

  const formatBalance = (balance: number) =>
    new Intl.NumberFormat("vi-VN").format(balance);

  const { data: userRank } = useQuery({
    queryKey: ["user-rank", profile?.user_id],
    queryFn: async () => {
      if (!profile?.user_id) return null;
      const { data } = await supabase.rpc("get_user_rank", { p_user_id: profile.user_id });
      return data && data.length > 0 ? data[0] : null;
    },
    enabled: !!profile?.user_id,
  });

  const { data: allRanks } = useQuery({
    queryKey: ["all-ranks"],
    queryFn: async () => {
      const { data } = await supabase
        .from("ranks")
        .select("*")
        .eq("is_active", true)
        .order("min_deposit", { ascending: true });
      return data || [];
    },
    staleTime: 60000,
  });

  const { data: loyaltySettings } = useQuery({
    queryKey: ["loyalty-settings-dashboard"],
    queryFn: async () => {
      const keys = ["loyalty_points_rate", "loyalty_redeem_rate", "loyalty_min_redeem", "loyalty_enabled"];
      const { data } = await supabase.from("site_settings").select("key, value").in("key", keys);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return {
        redeemRate: parseFloat(map.loyalty_redeem_rate || "10"),
        minRedeem: parseInt(map.loyalty_min_redeem || "100"),
        enabled: map.loyalty_enabled !== "false",
      };
    },
    staleTime: 60000,
  });

  const { data: orderStats } = useQuery({
    queryKey: ["dashboard-order-stats", profile?.user_id],
    queryFn: async () => {
      if (!profile?.user_id) return { total: 0, pending: 0, spent: 0, monthDeposit: 0, totalDeposit: 0 };
      const { data: orders } = await supabase
        .from("orders")
        .select("id, status, charge")
        .eq("user_id", profile.user_id);
      const total = orders?.length || 0;
      const pending = orders?.filter(o => o.status === "pending" || o.status === "processing").length || 0;
      const spent = orders?.reduce((sum, o) => sum + Number(o.charge || 0), 0) || 0;

      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);
      const { data: allDeposits } = await supabase
        .from("transactions")
        .select("amount, created_at")
        .eq("user_id", profile.user_id)
        .eq("type", "deposit")
        .eq("status", "completed");

      const monthDeposit = allDeposits
        ?.filter(d => new Date(d.created_at) >= startOfMonth)
        .reduce((sum, d) => sum + Number(d.amount || 0), 0) || 0;
      const totalDeposit = allDeposits?.reduce((sum, d) => sum + Number(d.amount || 0), 0) || 0;

      return { total, pending, spent, monthDeposit, totalDeposit };
    },
    enabled: !!profile?.user_id,
  });

  const { data: recentNotifications } = useQuery({
    queryKey: ["dashboard-notifications", profile?.user_id],
    queryFn: async () => {
      if (!profile?.user_id) return [];
      const { data } = await supabase
        .from("notifications")
        .select("*")
        .eq("user_id", profile.user_id)
        .order("created_at", { ascending: false })
        .limit(5);
      return data || [];
    },
    enabled: !!profile?.user_id,
  });

  const { data: recentOrders } = useQuery({
    queryKey: ["dashboard-recent-orders", profile?.user_id],
    queryFn: async () => {
      if (!profile?.user_id) return [];
      const { data: orders } = await supabase
        .from("orders")
        .select("id, status, charge, quantity, created_at, service_id, link")
        .eq("user_id", profile.user_id)
        .order("created_at", { ascending: false })
        .limit(5);
      if (!orders || orders.length === 0) return [];
      const serviceIds = Array.from(new Set(orders.map((o: any) => o.service_id).filter(Boolean)));
      const serviceMap: Record<string, string> = {};
      if (serviceIds.length > 0) {
        const { data: services } = await supabase
          .from("services")
          .select("id, name")
          .in("id", serviceIds);
        (services || []).forEach((s: any) => { serviceMap[s.id] = s.name; });
      }
      return orders.map((o: any) => ({ ...o, service_name: serviceMap[o.service_id] || "Dịch vụ" }));
    },
    enabled: !!profile?.user_id,
  });

  const { data: announcements } = useQuery({
    queryKey: ["dashboard-announcements"],
    queryFn: async () => {
      const { data } = await supabase
        .from("web_announcements")
        .select("*")
        .eq("is_visible", true)
        .order("is_pinned", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(3);
      return data || [];
    },
    staleTime: 60000,
  });

  const { data: systemNotice } = useQuery({
    queryKey: ["system_notice"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("value").eq("key", "system_notice").single();
      return data?.value || "";
    },
    staleTime: 60000,
  });

  const { data: contactLinks } = useQuery({
    queryKey: ["dashboard-contact-links"],
    queryFn: async () => {
      const { data } = await supabase
        .from("contact_links")
        .select("*")
        .eq("is_active", true)
        .order("sort_order");
      return data || [];
    },
    staleTime: 60000,
  });

  const { data: showSupportSection } = useQuery({
    queryKey: ["show_support_section"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("value").eq("key", "show_support_section").single();
      return data?.value !== "false";
    },
    staleTime: 60000,
  });

  const { data: faqItems } = useQuery({
    queryKey: ["dashboard-faqs"],
    queryFn: async () => {
      const { data } = await supabase
        .from("faqs")
        .select("*")
        .eq("is_active", true)
        .order("sort_order");
      return data || [];
    },
    staleTime: 60000,
  });

  const { data: siteSettings } = useQuery({
    queryKey: ["dashboard-site-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("key, value").in("key", ["telegram_link"]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 60000,
  });

  const getRankProgress = () => {
    if (!allRanks || allRanks.length === 0) return 20;
    const totalDep = orderStats?.totalDeposit || 0;
    const currentRankIdx = allRanks.findIndex(r => r.name === userRank?.rank_name);
    if (currentRankIdx < 0) return 10;
    if (currentRankIdx >= allRanks.length - 1) return 100;
    const current = allRanks[currentRankIdx];
    const next = allRanks[currentRankIdx + 1];
    const progress = ((totalDep - current.min_deposit) / (next.min_deposit - current.min_deposit)) * 100;
    return Math.min(Math.max(progress, 5), 100);
  };

  const getNextRank = () => {
    if (!allRanks || allRanks.length === 0) return null;
    const currentRankIdx = allRanks.findIndex(r => r.name === userRank?.rank_name);
    if (currentRankIdx < 0 || currentRankIdx >= allRanks.length - 1) return null;
    return allRanks[currentRankIdx + 1];
  };

  const rankDisplayName = userRank?.rank_name || "Thành viên";
  const rankColor = userRank?.rank_color || "#6366f1";
  const rankIcon = userRank?.rank_icon || "👤";
  const rankDiscount = userRank?.rank_discount || 0;
  const rankProgress = getRankProgress();
  const nextRank = getNextRank();

  const filteredNotifications = showImportantOnly
    ? recentNotifications?.filter((n: any) => n.type === "warning" || n.type === "error")
    : recentNotifications;

  const getIconForLink = (title: string, url: string) => {
    const t = title.toLowerCase();
    const u = url.toLowerCase();
    if (t.includes("telegram") || u.includes("t.me")) return Send;
    if (t.includes("nạp") || t.includes("deposit")) return CreditCard;
    if (t.includes("hỗ trợ") || t.includes("support") || t.includes("quản trị")) return Headphones;
    if (t.includes("zalo")) return MessageCircle;
    return Globe;
  };

  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
  };

  const formatDateTime = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} lúc ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  };

  const getOrderStatusInfo = (status: string) => {
    const map: Record<string, { label: string; className: string }> = {
      pending: { label: "Chờ xử lý", className: "bg-muted text-foreground/70 border-border" },
      processing: { label: "Đang chạy", className: "bg-primary/15 text-primary border-primary/30" },
      in_progress: { label: "Đang chạy", className: "bg-primary/15 text-primary border-primary/30" },
      completed: { label: "Hoàn thành", className: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" },
      partial: { label: "Một phần", className: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30" },
      cancelled: { label: "Đã hủy", className: "bg-destructive/15 text-destructive border-destructive/30" },
      refunded: { label: "Hoàn tiền", className: "bg-destructive/10 text-destructive border-destructive/30" },
    };
    return map[status] || { label: status, className: "bg-muted text-foreground/70 border-border" };
  };

  const quickDepositAmounts = [50000, 100000, 500000];

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <h1 className="text-lg sm:text-xl font-bold">Trang Tổng Quan</h1>

        {/* System Notice */}
        {systemNotice && (
          <Alert className="border-primary/30 bg-primary/5">
            <Megaphone className="h-4 w-4 text-primary" />
            <AlertDescription className="text-sm">{systemNotice}</AlertDescription>
          </Alert>
        )}

        {/* 2-column layout on desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* LEFT COLUMN - Main content */}
          <div className="lg:col-span-2 space-y-4">
            {/* Profile Card */}
            <Card className="overflow-hidden border-t-4" style={{ borderTopColor: rankColor }}>
              <CardContent className="p-4 sm:p-6">
                {/* User Info Row */}
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-muted shrink-0 border-3 overflow-hidden shadow-md" style={{ borderColor: `${rankColor}40` }}>
                    {profile?.avatar_url ? (
                      <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-muted to-muted-foreground/20 flex items-center justify-center">
                        <svg viewBox="0 0 80 80" className="w-full h-full text-muted-foreground/40">
                          <circle cx="40" cy="28" r="14" fill="currentColor" />
                          <ellipse cx="40" cy="65" rx="22" ry="16" fill="currentColor" />
                        </svg>
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="text-lg sm:text-xl font-bold truncate" style={{ color: rankColor }}>
                        {profile?.username || "User"}
                      </h2>
                      <div className="relative shrink-0" title="Tài khoản đã xác minh">
                        <svg className="h-[22px] w-[22px]" viewBox="0 0 24 24" fill="none">
                          <defs>
                            <linearGradient id="verifiedGrad" x1="0" y1="0" x2="24" y2="24">
                              <stop offset="0%" stopColor="#1D9BF0" />
                              <stop offset="100%" stopColor="#1A8CD8" />
                            </linearGradient>
                          </defs>
                          <path d="M22.25 12c0-1.43-.88-2.67-2.19-3.34.46-1.39.2-2.97-.81-3.98s-2.59-1.27-3.98-.81C14.67 2.63 13.43 1.75 12 1.75S9.33 2.63 8.73 3.87c-1.39-.46-2.97-.2-3.98.81s-1.27 2.59-.81 3.98C2.63 9.33 1.75 10.57 1.75 12s.88 2.67 2.19 3.34c-.46 1.39-.2 2.97.81 3.98s2.59 1.27 3.98.81c.6 1.24 1.84 2.12 3.27 2.12s2.67-.88 3.27-2.12c1.39.46 2.97.2 3.98-.81s1.27-2.59.81-3.98c1.31-.67 2.19-1.91 2.19-3.34z" fill="url(#verifiedGrad)" />
                          <path d="M9.28 12.54l1.97 1.97 3.47-3.97" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                        </svg>
                      </div>
                    </div>
                    <p className="text-xs sm:text-sm text-muted-foreground truncate flex items-center gap-1">
                      <span>✉</span> {user?.email}
                    </p>
                    <div className="flex items-center gap-1.5">
                      <Badge
                        variant="outline"
                        className="text-[10px] sm:text-xs font-semibold px-2 py-0.5"
                        style={{
                          color: rankColor,
                          borderColor: `${rankColor}40`,
                          backgroundColor: `${rankColor}10`,
                        }}
                      >
                        <span className="mr-1">{rankIcon}</span> {rankDisplayName}
                      </Badge>
                      {rankDiscount > 0 && (
                        <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5">
                          -{rankDiscount}%
                        </Badge>
                      )}
                    </div>
                  </div>
                </div>

                <div className="border-t border-border my-4" />

                {/* Stats Row - 3 columns like reference */}
                <div className="grid grid-cols-3 gap-3 sm:gap-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-emerald-500/10 flex items-center justify-center shrink-0">
                      <Wallet className="h-4 w-4 sm:h-5 sm:w-5 text-emerald-500" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] sm:text-[11px] text-muted-foreground">Số Dư</p>
                      <div className="flex items-center gap-0.5">
                        <p className="text-xs sm:text-base font-bold truncate">{formatBalance(profile?.balance || 0)}</p>
                        <span className="text-[10px] sm:text-xs text-emerald-500 font-bold shrink-0">đ</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-orange-500/10 flex items-center justify-center shrink-0">
                      <TrendingUp className="h-4 w-4 sm:h-5 sm:w-5 text-orange-500" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] sm:text-[11px] text-muted-foreground">Tổng nạp tháng</p>
                      <div className="flex items-center gap-0.5">
                        <p className="text-xs sm:text-base font-bold truncate">{formatBalance(orderStats?.monthDeposit || 0)}</p>
                        <span className="text-[10px] sm:text-xs text-orange-500 font-bold shrink-0">đ</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${rankColor}15` }}>
                      <Crown className="h-4 w-4 sm:h-5 sm:w-5" style={{ color: rankColor }} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] sm:text-[11px] text-muted-foreground">Cấp bậc</p>
                      <p className="text-xs sm:text-sm font-bold truncate" style={{ color: rankColor }}>{rankDisplayName}</p>
                    </div>
                  </div>
                </div>

                {/* Rank Progress */}
                {nextRank && (
                  <div className="mt-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-[10px] text-muted-foreground">Tiến độ thăng hạng</p>
                      <p className="text-[10px] text-muted-foreground">
                        Tiếp: <span className="font-medium">{nextRank.name}</span> ({formatBalance(nextRank.min_deposit)}đ)
                      </p>
                    </div>
                    <Progress value={rankProgress} className="h-2" />
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Quick Stats Summary - Orders snapshot */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Card className="overflow-hidden group hover:shadow-lg hover:shadow-blue-500/20 transition-all duration-300 hover:-translate-y-0.5 border-blue-500/20 hover:border-blue-500/40">
                <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-3 sm:p-4 flex items-center gap-2.5 relative">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-500/10 group-hover:bg-blue-500/20 flex items-center justify-center shrink-0 transition-colors">
                    <ShoppingBag className="h-4 w-4 sm:h-5 sm:w-5 text-blue-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-[11px] text-muted-foreground">Tổng đơn</p>
                    <p className="text-sm sm:text-base font-bold truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">{orderStats?.total || 0}</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="overflow-hidden group hover:shadow-lg hover:shadow-amber-500/20 transition-all duration-300 hover:-translate-y-0.5 border-amber-500/20 hover:border-amber-500/40">
                <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-3 sm:p-4 flex items-center gap-2.5 relative">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-500/10 group-hover:bg-amber-500/20 flex items-center justify-center shrink-0 transition-colors">
                    <Clock className="h-4 w-4 sm:h-5 sm:w-5 text-amber-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-[11px] text-muted-foreground">Đang xử lý</p>
                    <p className="text-sm sm:text-base font-bold truncate group-hover:text-amber-600 dark:group-hover:text-amber-400 transition-colors">{orderStats?.pending || 0}</p>
                  </div>
                </CardContent>
              </Card>
              <Card className="overflow-hidden group hover:shadow-lg hover:shadow-purple-500/20 transition-all duration-300 hover:-translate-y-0.5 border-purple-500/20 hover:border-purple-500/40">
                <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-3 sm:p-4 flex items-center gap-2.5 relative">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-purple-500/10 group-hover:bg-purple-500/20 flex items-center justify-center shrink-0 transition-colors">
                    <Package className="h-4 w-4 sm:h-5 sm:w-5 text-purple-500" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] sm:text-[11px] text-muted-foreground">Đã chi</p>
                    <p className="text-sm sm:text-base font-bold truncate group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors">{formatBalance(orderStats?.spent || 0)}đ</p>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Telegram Link Banner */}
            {!profile?.telegram_chat_id && (
              <Card className="border-primary/30 bg-primary/5 overflow-hidden">
                <CardContent className="p-3 sm:p-4 flex items-center gap-3 flex-wrap">
                  <span className="text-lg">💎</span>
                  <p className="text-xs sm:text-sm flex-1">
                    <span className="font-medium">Khách hàng mới:</span>{" "}
                    <span className="text-primary font-semibold">Liên kết Telegram</span> để nhận tất cả thông báo và bảo mật tài khoản
                  </p>
                  <Link to="/account">
                    <Button size="sm" className="gap-1.5 text-xs h-8">
                      <Send className="h-3.5 w-3.5" /> Liên kết ngay
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            )}

            {/* Loyalty Points Widget */}
            {loyaltySettings?.enabled && (
              <Card className="border-border">
                <CardContent className="p-3 sm:p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                        <Coins className="h-4 w-4 sm:h-5 sm:w-5 text-primary" />
                      </div>
                      <div>
                        <p className="text-[10px] sm:text-[11px] text-muted-foreground">Điểm thưởng</p>
                        <div className="flex items-center gap-2">
                          <p className="text-base sm:text-lg font-bold text-primary">
                            {((profile as any)?.total_points || 0).toLocaleString("vi-VN")}
                          </p>
                          <span className="text-[10px] sm:text-xs text-muted-foreground">
                            ≈ {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(
                              ((profile as any)?.total_points || 0) * (loyaltySettings?.redeemRate || 10)
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      className="gap-1.5 shrink-0 text-xs"
                      onClick={() => navigate("/loyalty")}
                    >
                      <Gift className="h-3.5 w-3.5" />
                      Đổi điểm
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Announcements - styled like reference with admin avatar */}
            {announcements && announcements.length > 0 && (
              <div className="space-y-3">
                {announcements.map((ann: any) => (
                  <Card key={ann.id} className={cn("overflow-hidden", ann.is_pinned && "border-primary/30")}>
                    <CardContent className="p-4 sm:p-5">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                          <Megaphone className="h-5 w-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1.5">
                            <span className="text-sm font-bold">Quản Trị Viên</span>
                            {ann.is_pinned && (
                              <Badge variant="outline" className="text-[10px] border-primary/30 text-primary">📌 Ghim</Badge>
                            )}
                          </div>
                          <p className="text-[10px] text-muted-foreground mb-2">{formatDateTime(ann.created_at)}</p>
                          <div
                            className="text-xs sm:text-sm text-foreground/90 leading-relaxed prose prose-sm max-w-none"
                            dangerouslySetInnerHTML={safeHtml(ann.content)}
                          />
                          {ann.image_url && (
                            <img
                              src={ann.image_url}
                              alt=""
                              className="mt-3 rounded-lg max-h-[200px] w-auto object-contain"
                              loading="lazy"
                            />
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN - Sidebar widgets */}
          <div className="space-y-4">
            {/* Quick Deposit Card */}
            <Card className="border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 to-emerald-500/10 overflow-hidden">
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-sm flex items-center gap-1.5">
                    <Zap className="h-4 w-4 text-emerald-500" />
                    Nạp tiền nhanh
                  </h3>
                  <span className="text-[10px] text-muted-foreground">
                    Số dư: <b className="text-emerald-600 dark:text-emerald-400">{formatBalance(profile?.balance || 0)}đ</b>
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {quickDepositAmounts.map((amount) => (
                    <Link key={amount} to={`/deposit?amount=${amount}`}>
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full text-xs h-9 border-emerald-500/30 hover:bg-emerald-500/10 hover:border-emerald-500/50"
                      >
                        +{amount >= 1000000 ? `${amount / 1000000}M` : `${amount / 1000}k`}
                      </Button>
                    </Link>
                  ))}
                </div>
                <Link to="/deposit">
                  <Button size="sm" className="w-full gap-1.5 text-xs h-9 bg-emerald-500 hover:bg-emerald-600 text-white">
                    <CreditCard className="h-3.5 w-3.5" />
                    Nạp tiền ngay
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Recent Orders Card */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-sm flex items-center gap-1.5">
                    <Package className="h-4 w-4 text-primary" />
                    Đơn hàng gần đây
                  </h3>
                  <Link to="/orders" className="text-[10px] text-primary hover:underline">
                    Xem tất cả
                  </Link>
                </div>
                {(!recentOrders || recentOrders.length === 0) ? (
                  <div className="py-6 text-center">
                    <Package className="h-8 w-8 mx-auto text-muted-foreground/40 mb-2" />
                    <p className="text-xs text-muted-foreground mb-3">Chưa có đơn hàng nào</p>
                    <Link to="/services">
                      <Button size="sm" variant="outline" className="text-xs h-8 gap-1.5">
                        Đặt đơn đầu tiên <ArrowRight className="h-3 w-3" />
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {recentOrders.map((o: any) => {
                      const info = getOrderStatusInfo(o.status);
                      return (
                        <Link
                          to="/orders"
                          key={o.id}
                          className="block p-2.5 rounded-lg border border-border/50 hover:border-primary/30 hover:bg-accent/40 transition-all"
                        >
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <p className="text-xs font-medium truncate flex-1">{o.service_name}</p>
                            <Badge
                              variant="outline"
                              className={cn("text-[9px] px-1.5 py-0 shrink-0 font-medium", info.className)}
                            >
                              {info.label}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                            <span>SL: <b className="text-foreground/80">{o.quantity?.toLocaleString("vi-VN")}</b></span>
                            <span>{formatBalance(Number(o.charge || 0))}đ</span>
                            <span>{formatDate(o.created_at)}</span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Activity */}
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-sm flex items-center gap-1.5">
                    <Bell className="h-4 w-4 text-primary" />
                    Hoạt động mới
                  </h3>
                </div>
                <div className="flex items-center gap-2 mb-3">
                  <Checkbox
                    checked={showImportantOnly}
                    onCheckedChange={(v) => setShowImportantOnly(!!v)}
                    id="important-filter"
                    className="h-3.5 w-3.5"
                  />
                  <label htmlFor="important-filter" className="text-[11px] text-muted-foreground cursor-pointer">
                    Lọc thông báo quan trọng
                  </label>
                </div>

                {(!filteredNotifications || filteredNotifications.length === 0) ? (
                  <p className="text-xs text-muted-foreground py-4 text-center">
                    Chưa có hoạt động
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {filteredNotifications.map((n: any) => (
                      <div key={n.id} className="flex items-start gap-2.5 p-2 rounded-lg hover:bg-accent/50 transition-colors">
                        <Badge variant="outline" className="text-[10px] shrink-0 mt-0.5 font-mono px-1.5 py-0">
                          {formatDate(n.created_at)}
                        </Badge>
                        <p className="text-xs leading-relaxed line-clamp-2">{n.message || n.title}</p>
                      </div>
                    ))}
                  </div>
                )}

                <Link to="/notifications" className="block mt-3">
                  <Button variant="outline" size="sm" className="w-full text-xs h-8">
                    Xem tất cả thông báo
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Support Links - Grid layout like reference */}
            {showSupportSection !== false && contactLinks && contactLinks.length > 0 && (
              <Card>
                <CardContent className="p-4">
                  <h3 className="font-bold text-sm mb-3">Bạn cần hỗ trợ?</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {contactLinks.map((link: any) => {
                      const isExternal = link.url?.startsWith("http");
                      const Wrapper = isExternal ? "a" : Link;
                      const wrapperProps = isExternal
                        ? { href: link.url, target: "_blank", rel: "noopener noreferrer" }
                        : { to: link.url || "#" };
                      return (
                        <Wrapper
                          key={link.id}
                          {...(wrapperProps as any)}
                          className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border/50 hover:bg-accent/50 hover:border-primary/30 transition-all group"
                        >
                          <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0 overflow-hidden group-hover:bg-primary/10 transition-colors">
                            {link.icon_url ? (
                              <img src={link.icon_url} alt={link.title} className="w-6 h-6 object-contain" />
                            ) : (
                              <Globe className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>
                          <span className="text-xs font-medium truncate">{link.title}</span>
                        </Wrapper>
                      );
                    })}

                    {/* Quick deposit link */}
                    <Link
                      to="/deposit"
                      className="flex items-center gap-2.5 p-2.5 rounded-lg border border-border/50 hover:bg-accent/50 hover:border-primary/30 transition-all group"
                    >
                      <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0 group-hover:bg-emerald-500/20 transition-colors">
                        <CreditCard className="h-4 w-4 text-emerald-500" />
                      </div>
                      <span className="text-xs font-medium">Nạp Tiền</span>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* FAQ - Collapsible like reference */}
            {faqItems && faqItems.length > 0 && (
              <Card>
                <CardContent className="p-4">
                  <button
                    onClick={() => setFaqExpanded(!faqExpanded)}
                    className="w-full flex items-center justify-between"
                  >
                    <h3 className="font-bold text-sm">Câu hỏi thường gặp (nhấn để xem)</h3>
                    {faqExpanded ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                  </button>

                  {faqExpanded && (
                    <div className="mt-3 space-y-1">
                      {faqItems.map((item: any) => (
                        <div key={item.id} className="flex items-start gap-2 px-1 py-2 rounded-lg hover:bg-accent/50 transition-colors cursor-pointer">
                          <span className="text-primary text-sm shrink-0">👉</span>
                          <div className="flex-1 min-w-0">
                            <span className="text-xs text-primary font-medium">{item.question}</span>
                            {item.answer && (
                              <p className="text-[10px] text-muted-foreground mt-1" dangerouslySetInnerHTML={safeHtml(item.answer)} />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Floating chat button */}
      <Link
        to="/tickets"
        className="fixed bottom-4 right-4 z-20 w-12 h-12 rounded-full bg-primary shadow-lg shadow-primary/30 flex items-center justify-center hover:scale-110 transition-transform"
      >
        <MessageCircle className="h-5 w-5 text-primary-foreground" />
      </Link>
    </DashboardLayout>
  );
}

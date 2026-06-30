import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import {
  Users, ShoppingCart, Wallet, LifeBuoy, TrendingUp, Clock,
  CheckCircle, XCircle, RefreshCw, Package, ArrowUpRight,
  Activity, Zap, AlertTriangle, Settings, Server, LayoutGrid,
  Shield, Crown, Gift, Tag, Bell, FileText, Globe, ScrollText, Plug
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

interface Stats {
  totalUsers: number; totalOrders: number; totalRevenue: number; pendingOrders: number;
  processingOrders: number; completedOrders: number; cancelledOrders: number;
  openTickets: number; totalDeposits: number; totalServices: number;
}

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);
const formatCompact = (n: number) => {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
};
const formatDate = (d: string) => new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
const formatShortDate = (d: string) => { const dt = new Date(d); return `${dt.getDate()}/${dt.getMonth() + 1}`; };

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ElementType }> = {
  pending: { label: "Chờ xử lý", variant: "secondary", icon: Clock },
  processing: { label: "Đang chạy", variant: "outline", icon: RefreshCw },
  completed: { label: "Hoàn thành", variant: "default", icon: CheckCircle },
  cancelled: { label: "Đã hủy", variant: "destructive", icon: XCircle },
  partial: { label: "Hoàn 1 phần", variant: "secondary", icon: AlertTriangle },
};

const chartConfig = {
  revenue: { label: "Doanh thu", color: "hsl(var(--primary))" },
  orders: { label: "Đơn hàng", color: "hsl(var(--primary))" },
};

export default function AdminDashboard() {
  const [stats, setStats] = useState<Stats>({
    totalUsers: 0, totalOrders: 0, totalRevenue: 0, pendingOrders: 0,
    processingOrders: 0, completedOrders: 0, cancelledOrders: 0,
    openTickets: 0, totalDeposits: 0, totalServices: 0,
  });
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [allOrders, setAllOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    const [usersRes, ordersRes, pendingRes, processingRes, completedRes, cancelledRes, ticketsRes, depositsRes, servicesRes, recentRes] = await Promise.all([
      supabase.from("profiles").select("id", { count: "exact", head: true }),
      supabase.from("orders").select("charge, created_at"),
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "processing"),
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "completed"),
      supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "cancelled"),
      supabase.from("tickets").select("id", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("transactions").select("amount").eq("type", "deposit").eq("status", "completed"),
      supabase.from("services").select("id", { count: "exact", head: true }).eq("is_active", true),
      supabase.from("orders").select("id, link, charge, status, quantity, created_at, services(name)").order("created_at", { ascending: false }).limit(8),
    ]);

    const orderData = ordersRes.data || [];
    const totalRevenue = orderData.reduce((s, o) => s + Number(o.charge), 0);
    const totalDeposits = (depositsRes.data || []).reduce((s, d) => s + Number(d.amount), 0);

    setStats({
      totalUsers: usersRes.count || 0, totalOrders: orderData.length, totalRevenue,
      pendingOrders: pendingRes.count || 0, processingOrders: processingRes.count || 0,
      completedOrders: completedRes.count || 0, cancelledOrders: cancelledRes.count || 0,
      openTickets: ticketsRes.count || 0, totalDeposits, totalServices: servicesRes.count || 0,
    });
    setAllOrders(orderData);
    setRecentOrders(recentRes.data || []);
    setLoading(false);
  };

  const chartData = useMemo(() => {
    const days: Record<string, { date: string; revenue: number; orders: number }> = {};
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days[key] = { date: key, revenue: 0, orders: 0 };
    }
    allOrders.forEach(o => {
      const key = o.created_at?.slice(0, 10);
      if (days[key]) { days[key].revenue += Number(o.charge); days[key].orders++; }
    });
    return Object.values(days);
  }, [allOrders]);

  if (loading) {
    return (
      <AdminLayout>
        <div className="space-y-6">
          <Skeleton className="h-8 w-56" />
          <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
          <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-72 rounded-xl" /><Skeleton className="h-72 rounded-xl" /></div>
        </div>
      </AdminLayout>
    );
  }

  const mainCards = [
    { label: "Tổng người dùng", value: stats.totalUsers.toLocaleString(), icon: Users, color: "text-blue-500", bgColor: "bg-blue-500/10", href: "/admin/users" },
    { label: "Doanh thu", value: formatCompact(stats.totalRevenue), icon: TrendingUp, color: "text-emerald-500", bgColor: "bg-emerald-500/10", href: "/admin/orders" },
    { label: "Tổng nạp tiền", value: formatCompact(stats.totalDeposits), icon: Wallet, color: "text-amber-500", bgColor: "bg-amber-500/10", href: "/admin/transactions" },
    { label: "Dịch vụ hoạt động", value: stats.totalServices.toString(), icon: Package, color: "text-purple-500", bgColor: "bg-purple-500/10", href: "/admin/services" },
  ];

  const orderStatusCards = [
    { label: "Tổng đơn", value: stats.totalOrders, icon: ShoppingCart, color: "text-foreground" },
    { label: "Chờ xử lý", value: stats.pendingOrders, icon: Clock, color: "text-amber-500" },
    { label: "Đang chạy", value: stats.processingOrders, icon: RefreshCw, color: "text-blue-500" },
    { label: "Hoàn thành", value: stats.completedOrders, icon: CheckCircle, color: "text-emerald-500" },
    { label: "Đã hủy", value: stats.cancelledOrders, icon: XCircle, color: "text-destructive" },
  ];

  return (
    <AdminLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Activity className="h-4 w-4 text-primary" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold">Tổng quan</h1>
            </div>
            <p className="text-xs text-muted-foreground pl-10">
              Cập nhật lúc {new Date().toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => { setLoading(true); fetchData(); }} className="gap-1.5 self-start sm:self-auto">
            <RefreshCw className="h-3.5 w-3.5" /> Làm mới
          </Button>
        </div>

        {/* Main Stat Cards */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {mainCards.map((card) => (
            <Link key={card.label} to={card.href}>
              <Card className="hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 cursor-pointer group">
                <CardContent className="p-4 sm:p-5">
                  <div className="flex items-center justify-between mb-3">
                    <div className={`h-10 w-10 rounded-xl ${card.bgColor} flex items-center justify-center transition-transform group-hover:scale-110`}>
                      <card.icon className={`h-5 w-5 ${card.color}`} />
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground/30 group-hover:text-muted-foreground transition-colors" />
                  </div>
                  <p className="text-xl sm:text-2xl font-bold tracking-tight">{card.value}</p>
                  <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">{card.label}</p>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>

        {/* Order Status Row */}
        <Card>
          <CardContent className="p-3 sm:p-4">
            <div className="flex items-center gap-2 mb-3">
              <ShoppingCart className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-semibold">Trạng thái đơn hàng</span>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 sm:gap-3">
              {orderStatusCards.map((card) => (
                <div key={card.label} className="text-center p-2 sm:p-3 rounded-lg bg-muted/50">
                  <card.icon className={`h-4 w-4 mx-auto mb-1.5 ${card.color}`} />
                  <p className="text-lg sm:text-xl font-bold">{card.value}</p>
                  <p className="text-[9px] sm:text-[10px] text-muted-foreground font-medium uppercase tracking-wider">{card.label}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Tickets + Services quick info */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="border-amber-500/20">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
                <LifeBuoy className="h-5 w-5 text-amber-500" />
              </div>
              <div>
                <p className="text-xl font-bold">{stats.openTickets}</p>
                <p className="text-xs text-muted-foreground">Ticket đang mở</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-primary/20">
            <CardContent className="p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Zap className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xl font-bold">{formatVND(stats.totalRevenue)}</p>
                <p className="text-xs text-muted-foreground">Tổng doanh thu</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Actions Grid */}
        <Card>
          <CardHeader className="pb-3 px-4 sm:px-6">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <Zap className="h-4 w-4 text-primary" /> Quản lý nhanh
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="px-4 sm:px-6 pb-4">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {[
                { label: "Người dùng", icon: Users, href: "/admin/users", color: "text-blue-500", bg: "bg-blue-500/10" },
                { label: "Dịch vụ", icon: Package, href: "/admin/services", color: "text-purple-500", bg: "bg-purple-500/10" },
                { label: "Đơn hàng", icon: ShoppingCart, href: "/admin/orders", color: "text-emerald-500", bg: "bg-emerald-500/10" },
                { label: "Giao dịch", icon: Wallet, href: "/admin/transactions", color: "text-amber-500", bg: "bg-amber-500/10" },
                { label: "NCC API", icon: Plug, href: "/admin/settings", color: "text-cyan-500", bg: "bg-cyan-500/10" },
                { label: "Thống kê NCC", icon: Server, href: "/admin/provider-stats", color: "text-indigo-500", bg: "bg-indigo-500/10" },
                { label: "Khuyến mãi", icon: Gift, href: "/admin/promotions", color: "text-pink-500", bg: "bg-pink-500/10" },
                { label: "Flash Sale", icon: Zap, href: "/admin/flash-sales", color: "text-orange-500", bg: "bg-orange-500/10" },
                { label: "Mã giảm giá", icon: Tag, href: "/admin/gift-codes", color: "text-teal-500", bg: "bg-teal-500/10" },
                { label: "Cấp bậc", icon: Crown, href: "/admin/ranks", color: "text-yellow-500", bg: "bg-yellow-500/10" },
                { label: "Điểm thưởng", icon: Crown, href: "/admin/loyalty", color: "text-violet-500", bg: "bg-violet-500/10" },
                { label: "Referral", icon: Users, href: "/admin/referrals", color: "text-rose-500", bg: "bg-rose-500/10" },
                { label: "Thông báo", icon: Bell, href: "/admin/notifications", color: "text-sky-500", bg: "bg-sky-500/10" },
                { label: "Tickets", icon: LifeBuoy, href: "/admin/tickets", color: "text-amber-600", bg: "bg-amber-600/10" },
                { label: "Blog", icon: FileText, href: "/admin/blog", color: "text-slate-500", bg: "bg-slate-500/10" },
                { label: "Landing Pages", icon: Globe, href: "/admin/landing-pages", color: "text-green-500", bg: "bg-green-500/10" },
                { label: "Phân quyền", icon: Shield, href: "/admin/roles", color: "text-red-500", bg: "bg-red-500/10" },
                { label: "Menu Config", icon: LayoutGrid, href: "/admin/settings", color: "text-fuchsia-500", bg: "bg-fuchsia-500/10" },
                { label: "Bảo mật", icon: Shield, href: "/admin/security", color: "text-destructive", bg: "bg-destructive/10" },
                { label: "Cài đặt", icon: Settings, href: "/admin/settings", color: "text-muted-foreground", bg: "bg-muted" },
              ].map((item) => (
                <Link key={item.label} to={item.href}>
                  <div className="flex items-center gap-2.5 p-2.5 rounded-lg border hover:shadow-sm hover:border-primary/20 transition-all group cursor-pointer">
                    <div className={`h-8 w-8 rounded-lg ${item.bg} flex items-center justify-center shrink-0 transition-transform group-hover:scale-110`}>
                      <item.icon className={`h-4 w-4 ${item.color}`} />
                    </div>
                    <span className="text-xs font-medium truncate">{item.label}</span>
                  </div>
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Charts */}
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader className="pb-2 px-4 sm:px-6">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Doanh thu 30 ngày</CardTitle>
                <Badge variant="secondary" className="text-[10px]">30 ngày</Badge>
              </div>
            </CardHeader>
            <CardContent className="px-2 sm:px-4 pb-4">
              <ChartContainer config={chartConfig} className="h-[220px] sm:h-[260px] w-full">
                <AreaChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 5 }}>
                  <defs>
                    <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" />
                  <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fontSize: 10 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => formatCompact(v)} className="text-muted-foreground" width={40} />
                  <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => `Ngày ${formatShortDate(v)}`} formatter={(value) => formatVND(Number(value))} />} />
                  <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="url(#revenueGradient)" strokeWidth={2} />
                </AreaChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2 px-4 sm:px-6">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-semibold">Đơn hàng 30 ngày</CardTitle>
                <Badge variant="secondary" className="text-[10px]">30 ngày</Badge>
              </div>
            </CardHeader>
            <CardContent className="px-2 sm:px-4 pb-4">
              <ChartContainer config={chartConfig} className="h-[220px] sm:h-[260px] w-full">
                <BarChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" />
                  <XAxis dataKey="date" tickFormatter={formatShortDate} tick={{ fontSize: 10 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 10 }} className="text-muted-foreground" width={30} />
                  <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => `Ngày ${formatShortDate(v)}`} />} />
                  <Bar dataKey="orders" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        </div>

        {/* Recent Orders */}
        <Card>
          <CardHeader className="px-4 sm:px-6 pb-0">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-semibold">Đơn hàng gần đây</CardTitle>
              <Link to="/admin/orders">
                <Button variant="ghost" size="sm" className="text-xs gap-1 text-muted-foreground hover:text-foreground">
                  Xem tất cả <ArrowUpRight className="h-3 w-3" />
                </Button>
              </Link>
            </div>
          </CardHeader>
          <CardContent className="p-0 mt-3">
            {/* Mobile cards */}
            <div className="space-y-2 p-3 md:hidden">
              {recentOrders.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <ShoppingCart className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">Chưa có đơn hàng</p>
                </div>
              ) : recentOrders.map((o) => {
                const sc = statusConfig[o.status] || { label: o.status, variant: "secondary" as const, icon: Clock };
                return (
                  <div key={o.id} className="p-3 rounded-xl border border-border/50 hover:border-border transition-colors">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-mono text-muted-foreground bg-muted px-1.5 py-0.5 rounded">#{o.id.slice(0, 8)}</span>
                      <Badge variant={sc.variant} className="text-[10px] gap-1">
                        <sc.icon className="h-3 w-3" />
                        {sc.label}
                      </Badge>
                    </div>
                    <p className="text-sm font-medium truncate">{(o.services as any)?.name || "—"}</p>
                    <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                      <span>SL: {o.quantity?.toLocaleString()}</span>
                      <span className="font-semibold text-foreground">{formatVND(o.charge)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm min-w-[600px]">
                <thead>
                  <tr className="border-b border-t bg-muted/30">
                    <th className="text-left py-3 px-4 font-medium text-xs text-muted-foreground uppercase tracking-wider">ID</th>
                    <th className="text-left py-3 px-4 font-medium text-xs text-muted-foreground uppercase tracking-wider">Dịch vụ</th>
                    <th className="text-left py-3 px-4 font-medium text-xs text-muted-foreground uppercase tracking-wider">Link</th>
                    <th className="text-right py-3 px-4 font-medium text-xs text-muted-foreground uppercase tracking-wider">SL</th>
                    <th className="text-right py-3 px-4 font-medium text-xs text-muted-foreground uppercase tracking-wider">Giá</th>
                    <th className="text-center py-3 px-4 font-medium text-xs text-muted-foreground uppercase tracking-wider">Trạng thái</th>
                    <th className="text-right py-3 px-4 font-medium text-xs text-muted-foreground uppercase tracking-wider">Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.length === 0 ? (
                    <tr><td colSpan={7} className="text-center text-muted-foreground py-8">Chưa có đơn hàng</td></tr>
                  ) : recentOrders.map((o) => {
                    const sc = statusConfig[o.status] || { label: o.status, variant: "secondary" as const, icon: Clock };
                    return (
                      <tr key={o.id} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                        <td className="py-3 px-4">
                          <span className="font-mono text-xs bg-muted px-1.5 py-0.5 rounded">{o.id.slice(0, 8)}</span>
                        </td>
                        <td className="py-3 px-4 text-xs max-w-[180px] truncate font-medium">{(o.services as any)?.name || "—"}</td>
                        <td className="py-3 px-4 max-w-[200px] truncate text-xs text-muted-foreground">{o.link}</td>
                        <td className="py-3 px-4 text-right text-xs">{o.quantity?.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right text-xs font-semibold">{formatVND(o.charge)}</td>
                        <td className="py-3 px-4 text-center">
                          <Badge variant={sc.variant} className="text-[10px] gap-1">
                            <sc.icon className="h-3 w-3" />
                            {sc.label}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-xs text-muted-foreground text-right whitespace-nowrap">{formatDate(o.created_at)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}

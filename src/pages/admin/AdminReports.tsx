import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell, Legend } from "recharts";
import { TrendingUp, Download, Calendar, DollarSign, ShoppingCart, Users, ArrowUpRight, ArrowDownRight } from "lucide-react";

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);
const formatCompact = (n: number) => {
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)}B`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
};

const COLORS = ["hsl(var(--primary))", "hsl(var(--destructive))", "hsl(var(--warning, 38 92% 50%))", "hsl(142 76% 36%)", "hsl(var(--muted-foreground))"];

export default function AdminReports() {
  const [range, setRange] = useState<"7" | "30" | "90" | "365">("30");
  const days = parseInt(range);

  const { data: orders = [] } = useQuery({
    queryKey: ["admin-report-orders", range],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - days);
      const { data } = await supabase.from("orders").select("charge, status, created_at, service_id, services(name, category_id, categories(name))").gte("created_at", since.toISOString());
      return data || [];
    },
  });

  const { data: deposits = [] } = useQuery({
    queryKey: ["admin-report-deposits", range],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - days);
      const { data } = await supabase.from("transactions").select("amount, created_at").eq("type", "deposit").eq("status", "completed").gte("created_at", since.toISOString());
      return data || [];
    },
  });

  const { data: newUsers = [] } = useQuery({
    queryKey: ["admin-report-users", range],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - days);
      const { data } = await supabase.from("profiles").select("created_at").gte("created_at", since.toISOString());
      return data || [];
    },
  });

  // Revenue by day
  const revenueChart = useMemo(() => {
    const map: Record<string, { date: string; revenue: number; orders: number; deposits: number }> = {};
    const now = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      map[key] = { date: key, revenue: 0, orders: 0, deposits: 0 };
    }
    orders.forEach((o: any) => {
      const key = o.created_at?.slice(0, 10);
      if (map[key]) { map[key].revenue += Number(o.charge); map[key].orders++; }
    });
    deposits.forEach((d: any) => {
      const key = d.created_at?.slice(0, 10);
      if (map[key]) map[key].deposits += Number(d.amount);
    });
    return Object.values(map);
  }, [orders, deposits, days]);

  // Status breakdown
  const statusBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach((o: any) => { counts[o.status] = (counts[o.status] || 0) + 1; });
    return Object.entries(counts).map(([name, value]) => ({ name: name === "completed" ? "Hoàn thành" : name === "pending" ? "Chờ xử lý" : name === "processing" ? "Đang chạy" : name === "cancelled" ? "Đã hủy" : name, value }));
  }, [orders]);

  // Top services
  const topServices = useMemo(() => {
    const map: Record<string, { name: string; revenue: number; count: number }> = {};
    orders.forEach((o: any) => {
      const name = (o.services as any)?.name || "Không xác định";
      if (!map[name]) map[name] = { name, revenue: 0, count: 0 };
      map[name].revenue += Number(o.charge);
      map[name].count++;
    });
    return Object.values(map).sort((a, b) => b.revenue - a.revenue).slice(0, 10);
  }, [orders]);

  const totalRevenue = orders.reduce((s: number, o: any) => s + Number(o.charge), 0);
  const totalDeposits = deposits.reduce((s: number, d: any) => s + Number(d.amount), 0);
  const totalOrders = orders.length;
  const totalNewUsers = newUsers.length;

  // Previous period comparison
  const avgDaily = totalRevenue / days;
  const chartConfig = {
    revenue: { label: "Doanh thu", color: "hsl(var(--primary))" },
    deposits: { label: "Nạp tiền", color: "hsl(142 76% 36%)" },
    orders: { label: "Đơn hàng", color: "hsl(var(--primary))" },
  };

  const exportCSV = () => {
    const header = "Ngày,Doanh thu,Đơn hàng,Nạp tiền\n";
    const rows = revenueChart.map(r => `${r.date},${r.revenue},${r.orders},${r.deposits}`).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `report-${range}days.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <TrendingUp className="h-4 w-4 text-primary" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold">Báo cáo doanh thu</h1>
            </div>
            <p className="text-xs text-muted-foreground pl-10">Phân tích chi tiết theo thời gian</p>
          </div>
          <div className="flex gap-2">
            <Select value={range} onValueChange={(v: any) => setRange(v)}>
              <SelectTrigger className="w-[140px] h-9">
                <Calendar className="h-3.5 w-3.5 mr-1.5" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">7 ngày</SelectItem>
                <SelectItem value="30">30 ngày</SelectItem>
                <SelectItem value="90">90 ngày</SelectItem>
                <SelectItem value="365">365 ngày</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" className="gap-1.5 h-9" onClick={exportCSV}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Doanh thu", value: formatVND(totalRevenue), icon: DollarSign, sub: `~${formatVND(avgDaily)}/ngày` },
            { label: "Tổng nạp tiền", value: formatVND(totalDeposits), icon: TrendingUp, sub: `${days} ngày` },
            { label: "Đơn hàng", value: totalOrders.toLocaleString(), icon: ShoppingCart, sub: `~${Math.round(totalOrders/days)}/ngày` },
            { label: "User mới", value: totalNewUsers.toLocaleString(), icon: Users, sub: `~${Math.round(totalNewUsers/days)}/ngày` },
          ].map((c) => (
            <Card key={c.label}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-2">
                  <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center">
                    <c.icon className="h-4 w-4 text-primary" />
                  </div>
                </div>
                <p className="text-xl font-bold">{c.value}</p>
                <p className="text-[11px] text-muted-foreground">{c.label} • {c.sub}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Revenue + Deposits Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold">Doanh thu & Nạp tiền</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-4">
            <ChartContainer config={chartConfig} className="h-[280px] w-full">
              <AreaChart data={revenueChart} margin={{ top: 5, right: 10, bottom: 5, left: 5 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="depGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(142 76% 36%)" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="hsl(142 76% 36%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" />
                <XAxis dataKey="date" tickFormatter={(v) => { const d = new Date(v); return `${d.getDate()}/${d.getMonth()+1}`; }} tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => formatCompact(v)} width={45} />
                <ChartTooltip content={<ChartTooltipContent formatter={(value) => formatVND(Number(value))} />} />
                <Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="url(#revGrad)" strokeWidth={2} name="Doanh thu" />
                <Area type="monotone" dataKey="deposits" stroke="hsl(142 76% 36%)" fill="url(#depGrad)" strokeWidth={2} name="Nạp tiền" />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Status Pie */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Phân bố trạng thái đơn</CardTitle>
            </CardHeader>
            <CardContent>
              <ChartContainer config={chartConfig} className="h-[220px] w-full">
                <PieChart>
                  <Pie data={statusBreakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={50} outerRadius={80} label={({ name, percent }) => `${name} ${(percent*100).toFixed(0)}%`}>
                    {statusBreakdown.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <ChartTooltip />
                  <Legend />
                </PieChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {/* Top Services */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">Top dịch vụ theo doanh thu</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2 max-h-[240px] overflow-y-auto">
                {topServices.map((s, i) => (
                  <div key={s.name} className="flex items-center gap-3 text-sm">
                    <span className="font-bold text-muted-foreground w-5">{i + 1}</span>
                    <div className="flex-1 min-w-0">
                      <p className="truncate font-medium text-xs">{s.name}</p>
                      <p className="text-[10px] text-muted-foreground">{s.count} đơn</p>
                    </div>
                    <span className="font-semibold text-xs whitespace-nowrap">{formatVND(s.revenue)}</span>
                  </div>
                ))}
                {topServices.length === 0 && <p className="text-sm text-muted-foreground text-center py-8">Chưa có dữ liệu</p>}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </AdminLayout>
  );
}

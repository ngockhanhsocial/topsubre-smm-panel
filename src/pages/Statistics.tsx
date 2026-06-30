import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { TrendingUp, ShoppingCart, Wallet, Calendar, Award } from "lucide-react";

const formatPrice = (p: number) => new Intl.NumberFormat("vi-VN").format(p);

const COLORS = [
  "hsl(var(--primary))",
  "hsl(var(--chart-2, 160 60% 45%))",
  "hsl(var(--chart-3, 30 80% 55%))",
  "hsl(var(--chart-4, 280 65% 60%))",
  "hsl(var(--chart-5, 340 75% 55%))",
];

export default function Statistics() {
  const { user } = useAuth();

  const { data: orders, isLoading } = useQuery({
    queryKey: ["user-orders-stats", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("orders")
        .select("id, charge, quantity, created_at, status, services(name)")
        .order("created_at", { ascending: false })
        .limit(1000);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: transactions } = useQuery({
    queryKey: ["user-transactions-stats", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("transactions")
        .select("amount, type, status, created_at")
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(500);
      return data || [];
    },
    enabled: !!user,
  });

  // Summary stats
  const stats = useMemo(() => {
    if (!orders) return { totalSpent: 0, totalOrders: 0, completedOrders: 0, avgOrderValue: 0, totalDeposited: 0 };
    const totalSpent = orders.reduce((s, o: any) => s + (o.charge || 0), 0);
    const completedOrders = orders.filter((o: any) => o.status === "completed").length;
    const totalDeposited = (transactions || []).filter((t: any) => t.type === "deposit").reduce((s, t: any) => s + (t.amount || 0), 0);
    return {
      totalSpent,
      totalOrders: orders.length,
      completedOrders,
      avgOrderValue: orders.length > 0 ? totalSpent / orders.length : 0,
      totalDeposited,
    };
  }, [orders, transactions]);

  // Daily spending last 30 days
  const dailyChart = useMemo(() => {
    if (!orders) return [];
    const now = new Date();
    const days: Record<string, { date: string; spent: number; count: number }> = {};
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days[key] = { date: `${d.getDate()}/${d.getMonth() + 1}`, spent: 0, count: 0 };
    }
    orders.forEach((o: any) => {
      const key = o.created_at?.slice(0, 10);
      if (days[key]) {
        days[key].spent += o.charge || 0;
        days[key].count += 1;
      }
    });
    return Object.values(days);
  }, [orders]);

  // Top services
  const topServices = useMemo(() => {
    if (!orders) return [];
    const map: Record<string, { name: string; total: number; count: number }> = {};
    orders.forEach((o: any) => {
      const name = o.services?.name || "Không rõ";
      if (!map[name]) map[name] = { name, total: 0, count: 0 };
      map[name].total += o.charge || 0;
      map[name].count += 1;
    });
    return Object.values(map).sort((a, b) => b.total - a.total).slice(0, 5);
  }, [orders]);

  // Monthly spending
  const monthlyChart = useMemo(() => {
    if (!orders) return [];
    const map: Record<string, { month: string; spent: number }> = {};
    orders.forEach((o: any) => {
      const d = new Date(o.created_at);
      const key = `${d.getMonth() + 1}/${d.getFullYear()}`;
      if (!map[key]) map[key] = { month: key, spent: 0 };
      map[key].spent += o.charge || 0;
    });
    return Object.values(map).reverse().slice(-6);
  }, [orders]);

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <TrendingUp className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground">Thống kê chi tiêu</h1>
            <p className="text-xs text-muted-foreground">Phân tích chi tiết hoạt động của bạn</p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { icon: Wallet, label: "Tổng chi tiêu", value: formatPrice(stats.totalSpent) + " đ", color: "text-primary" },
            { icon: ShoppingCart, label: "Tổng đơn", value: stats.totalOrders.toString(), color: "text-emerald-500" },
            { icon: Calendar, label: "Hoàn thành", value: stats.completedOrders.toString(), color: "text-blue-500" },
            { icon: Award, label: "TB/đơn", value: formatPrice(stats.avgOrderValue) + " đ", color: "text-amber-500" },
          ].map((s, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <s.icon className={`h-4 w-4 ${s.color}`} />
                  <span className="text-xs text-muted-foreground">{s.label}</span>
                </div>
                <p className="text-lg font-bold text-foreground">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Daily Chart */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Chi tiêu 30 ngày gần nhất</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={dailyChart}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} className="text-muted-foreground" />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v} className="text-muted-foreground" />
                  <Tooltip formatter={(v: number) => [formatPrice(v) + " đ", "Chi tiêu"]} labelFormatter={(l) => `Ngày ${l}`} />
                  <Area type="monotone" dataKey="spent" stroke="hsl(var(--primary))" fill="hsl(var(--primary) / 0.2)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Top Services */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Top dịch vụ đã mua</CardTitle>
            </CardHeader>
            <CardContent>
              {topServices.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Chưa có dữ liệu</p>
              ) : (
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={topServices} dataKey="total" nameKey="name" cx="50%" cy="50%" outerRadius={75} label={({ name, percent }) => `${name.slice(0, 15)} (${(percent * 100).toFixed(0)}%)`} labelLine={false}>
                        {topServices.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v: number) => [formatPrice(v) + " đ", "Tổng"]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
              <div className="space-y-2 mt-3">
                {topServices.map((s, i) => (
                  <div key={i} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      <span className="truncate text-foreground">{s.name}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="secondary" className="text-[10px] h-4">{s.count} đơn</Badge>
                      <span className="font-semibold">{formatPrice(s.total)} đ</span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Monthly Chart */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Chi tiêu theo tháng</CardTitle>
            </CardHeader>
            <CardContent>
              {monthlyChart.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-8">Chưa có dữ liệu</p>
              ) : (
                <div className="h-[250px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={monthlyChart}>
                      <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                      <XAxis dataKey="month" tick={{ fontSize: 10 }} className="text-muted-foreground" />
                      <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000000 ? `${(v / 1000000).toFixed(1)}M` : v >= 1000 ? `${(v / 1000).toFixed(0)}K` : v} className="text-muted-foreground" />
                      <Tooltip formatter={(v: number) => [formatPrice(v) + " đ", "Chi tiêu"]} />
                      <Bar dataKey="spent" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  );
}

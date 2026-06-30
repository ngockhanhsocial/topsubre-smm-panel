import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from "recharts";
import { Server, CheckCircle, XCircle, Clock, TrendingUp, Zap } from "lucide-react";
import { Progress } from "@/components/ui/progress";

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

export default function AdminProviderStats() {
  const { data: providers = [] } = useQuery({
    queryKey: ["admin-providers"],
    queryFn: async () => {
      const { data } = await supabase.from("api_providers").select("*").eq("is_active", true);
      return data || [];
    },
  });

  const { data: services = [] } = useQuery({
    queryKey: ["admin-all-services"],
    queryFn: async () => {
      const { data } = await supabase.from("services").select("id, name, provider_id, provider_service_id, price_per_1000").eq("is_active", true);
      return data || [];
    },
  });

  const { data: recentOrders = [] } = useQuery({
    queryKey: ["admin-provider-orders"],
    queryFn: async () => {
      const since = new Date();
      since.setDate(since.getDate() - 30);
      const { data } = await supabase.from("orders").select("status, charge, service_id, created_at").gte("created_at", since.toISOString());
      return data || [];
    },
  });

  // Build service -> provider mapping
  const serviceProviderMap = useMemo(() => {
    const map: Record<string, string> = {};
    services.forEach((s: any) => { if (s.provider_id) map[s.id] = s.provider_id; });
    return map;
  }, [services]);

  // Provider stats
  const providerStats = useMemo(() => {
    const stats: Record<string, {
      name: string; total: number; completed: number; cancelled: number;
      pending: number; processing: number; revenue: number; services: number;
    }> = {};
    
    providers.forEach((p: any) => {
      stats[p.id] = { name: p.name, total: 0, completed: 0, cancelled: 0, pending: 0, processing: 0, revenue: 0, services: 0 };
    });

    // Count services per provider
    services.forEach((s: any) => {
      if (s.provider_id && stats[s.provider_id]) stats[s.provider_id].services++;
    });

    // Count orders per provider
    recentOrders.forEach((o: any) => {
      const pid = serviceProviderMap[o.service_id];
      if (pid && stats[pid]) {
        stats[pid].total++;
        stats[pid].revenue += Number(o.charge);
        if (o.status === "completed") stats[pid].completed++;
        else if (o.status === "cancelled") stats[pid].cancelled++;
        else if (o.status === "pending") stats[pid].pending++;
        else if (o.status === "processing") stats[pid].processing++;
      }
    });

    return Object.values(stats).sort((a, b) => b.revenue - a.revenue);
  }, [providers, services, recentOrders, serviceProviderMap]);

  const chartConfig = { completed: { label: "Hoàn thành", color: "hsl(142 76% 36%)" }, cancelled: { label: "Đã hủy", color: "hsl(var(--destructive))" } };

  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center gap-2 mb-1">
          <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
            <Server className="h-4 w-4 text-primary" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Thống kê Nhà cung cấp</h1>
            <p className="text-xs text-muted-foreground">So sánh hiệu suất, tỷ lệ thành công 30 ngày gần đây</p>
          </div>
        </div>

        {/* Summary */}
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <Card><CardContent className="p-4 text-center">
            <Server className="h-6 w-6 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{providers.length}</p>
            <p className="text-xs text-muted-foreground">NCC hoạt động</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <Zap className="h-6 w-6 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{services.length}</p>
            <p className="text-xs text-muted-foreground">Dịch vụ</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <CheckCircle className="h-6 w-6 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{recentOrders.filter((o: any) => o.status === "completed").length}</p>
            <p className="text-xs text-muted-foreground">Đơn hoàn thành</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <TrendingUp className="h-6 w-6 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{formatVND(recentOrders.reduce((s: number, o: any) => s + Number(o.charge), 0))}</p>
            <p className="text-xs text-muted-foreground">Tổng doanh thu</p>
          </CardContent></Card>
        </div>

        {/* Comparison Chart */}
        {providerStats.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold">So sánh tỷ lệ hoàn thành</CardTitle>
            </CardHeader>
            <CardContent className="px-2 pb-4">
              <ChartContainer config={chartConfig} className="h-[250px] w-full">
                <BarChart data={providerStats.map(p => ({
                  name: p.name.length > 15 ? p.name.slice(0, 15) + "..." : p.name,
                  completed: p.completed,
                  cancelled: p.cancelled,
                }))} margin={{ top: 5, right: 10, bottom: 5, left: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" />
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} width={30} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="completed" fill="hsl(142 76% 36%)" radius={[4, 4, 0, 0]} name="Hoàn thành" />
                  <Bar dataKey="cancelled" fill="hsl(var(--destructive))" radius={[4, 4, 0, 0]} name="Đã hủy" />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>
        )}

        {/* Provider cards */}
        <div className="space-y-3">
          {providerStats.map((p) => {
            const successRate = p.total > 0 ? Math.round((p.completed / p.total) * 100) : 0;
            return (
              <Card key={p.name}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Server className="h-4 w-4 text-primary" />
                      <span className="font-semibold text-sm">{p.name}</span>
                      <Badge variant="secondary" className="text-[10px]">{p.services} dịch vụ</Badge>
                    </div>
                    <span className="text-sm font-bold">{formatVND(p.revenue)}</span>
                  </div>

                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs text-muted-foreground">Tỷ lệ thành công</span>
                    <span className="text-xs font-bold">{successRate}%</span>
                  </div>
                  <Progress value={successRate} className="h-2 mb-3" />

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2 rounded bg-muted/50">
                      <p className="text-sm font-bold">{p.total}</p>
                      <p className="text-[10px] text-muted-foreground">Tổng</p>
                    </div>
                    <div className="p-2 rounded bg-muted/50">
                      <p className="text-sm font-bold text-emerald-600">{p.completed}</p>
                      <p className="text-[10px] text-muted-foreground">Hoàn thành</p>
                    </div>
                    <div className="p-2 rounded bg-muted/50">
                      <p className="text-sm font-bold text-amber-600">{p.pending + p.processing}</p>
                      <p className="text-[10px] text-muted-foreground">Đang chạy</p>
                    </div>
                    <div className="p-2 rounded bg-muted/50">
                      <p className="text-sm font-bold text-destructive">{p.cancelled}</p>
                      <p className="text-[10px] text-muted-foreground">Đã hủy</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {providerStats.length === 0 && (
            <Card><CardContent className="p-8 text-center text-muted-foreground">Chưa có nhà cung cấp nào</CardContent></Card>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}

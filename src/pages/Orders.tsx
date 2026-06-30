import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, History, ShoppingCart, Clock, CheckCircle, XCircle, RefreshCw, AlertTriangle, ExternalLink, Heart, RotateCcw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const statusMap: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: typeof Clock }> = {
  pending: { label: "Chờ xử lý", variant: "secondary", icon: Clock },
  processing: { label: "Đang chạy", variant: "default", icon: RefreshCw },
  completed: { label: "Hoàn thành", variant: "outline", icon: CheckCircle },
  cancelled: { label: "Đã hủy", variant: "destructive", icon: XCircle },
  partial: { label: "Hoàn thành 1 phần", variant: "secondary", icon: AlertTriangle },
};

const formatPrice = (p: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(p);

export default function Orders() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: orders, isLoading } = useQuery({
    queryKey: ["orders", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("orders")
        .select("*, services(name)")
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  // Favorites
  const { data: favorites = [] } = useQuery({
    queryKey: ["favorites", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("favorites").select("service_id").eq("user_id", user!.id);
      return (data || []).map((f: any) => f.service_id as string);
    },
    enabled: !!user,
  });

  const toggleFavorite = async (serviceId: string) => {
    if (!serviceId) return;
    const isFav = favorites.includes(serviceId);
    if (isFav) {
      await supabase.from("favorites").delete().eq("user_id", user!.id).eq("service_id", serviceId);
    } else {
      await supabase.from("favorites").insert({ user_id: user!.id, service_id: serviceId });
    }
    queryClient.invalidateQueries({ queryKey: ["favorites", user?.id] });
    toast({ title: isFav ? "Đã xóa khỏi yêu thích" : "💛 Đã thêm vào yêu thích" });
  };

  const reorder = (order: any) => {
    // Navigate to services page with pre-filled data
    const params = new URLSearchParams();
    if (order.service_id) params.set("service", order.service_id);
    if (order.link) params.set("link", order.link);
    if (order.quantity) params.set("qty", String(order.quantity));
    navigate(`/services?${params.toString()}`);
    toast({ title: "🔄 Đang chuyển đến trang đặt hàng..." });
  };

  // Realtime
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("orders-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders", filter: `user_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["orders", user.id] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, queryClient]);

  const filtered = orders?.filter((o: any) => {
    const matchSearch = !search || o.link?.toLowerCase().includes(search.toLowerCase()) ||
      o.services?.name?.toLowerCase().includes(search.toLowerCase()) ||
      o.id?.includes(search);
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const stats = {
    total: orders?.length || 0,
    pending: orders?.filter((o: any) => o.status === "pending").length || 0,
    processing: orders?.filter((o: any) => o.status === "processing").length || 0,
    completed: orders?.filter((o: any) => o.status === "completed").length || 0,
  };

  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl gradient-primary flex items-center justify-center shadow-lg shadow-primary/25">
            <History className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Đơn hàng</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">{stats.total} đơn hàng</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Tổng", value: stats.total, icon: ShoppingCart, filter: "all" },
            { label: "Chờ xử lý", value: stats.pending, icon: Clock, filter: "pending" },
            { label: "Đang chạy", value: stats.processing, icon: RefreshCw, filter: "processing" },
            { label: "Hoàn thành", value: stats.completed, icon: CheckCircle, filter: "completed" },
          ].map((s, i) => (
            <Card key={i} className={`cursor-pointer transition-all hover:shadow-md ${statusFilter === s.filter ? "ring-2 ring-primary" : ""}`}
              onClick={() => setStatusFilter(s.filter)}>
              <CardContent className="p-3 sm:p-4 flex items-center gap-2 sm:gap-3">
                <div className="h-8 w-8 sm:h-9 sm:w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <s.icon className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-lg sm:text-xl font-bold">{s.value}</p>
                  <p className="text-[10px] sm:text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Tìm theo ID, link, dịch vụ..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-36"><SelectValue placeholder="Trạng thái" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả</SelectItem>
              <SelectItem value="pending">Chờ xử lý</SelectItem>
              <SelectItem value="processing">Đang chạy</SelectItem>
              <SelectItem value="completed">Hoàn thành</SelectItem>
              <SelectItem value="cancelled">Đã hủy</SelectItem>
              <SelectItem value="partial">Hoàn thành 1 phần</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}</div>
        ) : filtered?.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground"><ShoppingCart className="h-10 w-10 mx-auto mb-3 opacity-30" /><p>Chưa có đơn hàng nào</p></CardContent></Card>
        ) : (
          <>
            {/* Mobile */}
            <div className="space-y-3 md:hidden">
              {filtered?.map((order: any) => {
                const st = statusMap[order.status] || { label: order.status, variant: "secondary" as const, icon: Clock };
                const Icon = st.icon;
                const isFav = order.service_id && favorites.includes(order.service_id);
                return (
                  <Card key={order.id} className="overflow-hidden">
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-sm truncate">{order.services?.name || "—"}</p>
                          <p className="text-xs text-muted-foreground font-mono">#{order.id.slice(0, 8)}</p>
                        </div>
                        <Badge variant={st.variant} className="shrink-0 gap-1"><Icon className="h-3 w-3" />{st.label}</Badge>
                      </div>
                      <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2 truncate">
                        <ExternalLink className="h-3 w-3 shrink-0" />
                        <span className="truncate">{order.link}</span>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <div className="flex items-center gap-3">
                          <span className="text-muted-foreground">SL: <strong className="text-foreground">{order.quantity?.toLocaleString()}</strong></span>
                          <span className="font-semibold text-primary">{formatPrice(order.charge)}</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {order.service_id && (
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleFavorite(order.service_id)}>
                              <Heart className={`h-3.5 w-3.5 ${isFav ? "fill-red-500 text-red-500" : "text-muted-foreground"}`} />
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => reorder(order)}>
                            <RotateCcw className="h-3.5 w-3.5 text-primary" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Desktop */}
            <Card className="hidden md:block">
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[800px]">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">ID</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">Dịch vụ</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">Link</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">SL</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">Chi phí</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">Trạng thái</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">Ngày</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered?.map((order: any) => {
                        const st = statusMap[order.status] || { label: order.status, variant: "secondary" as const, icon: Clock };
                        const isFav = order.service_id && favorites.includes(order.service_id);
                        return (
                          <tr key={order.id} className="border-b border-border/50 last:border-0 hover:bg-muted/30 transition-colors">
                            <td className="py-3 px-4 font-mono text-xs">{order.id.slice(0, 8)}</td>
                            <td className="py-3 px-4 max-w-[180px] truncate">{order.services?.name || "—"}</td>
                            <td className="py-3 px-4 text-xs max-w-[200px] truncate text-muted-foreground">{order.link}</td>
                            <td className="py-3 px-4">{order.quantity?.toLocaleString()}</td>
                            <td className="py-3 px-4 font-medium">{formatPrice(order.charge)}</td>
                            <td className="py-3 px-4"><Badge variant={st.variant}>{st.label}</Badge></td>
                            <td className="py-3 px-4 text-xs text-muted-foreground whitespace-nowrap">{new Date(order.created_at).toLocaleDateString("vi-VN")}</td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-1">
                                {order.service_id && (
                                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleFavorite(order.service_id)} title="Yêu thích">
                                    <Heart className={`h-3.5 w-3.5 ${isFav ? "fill-red-500 text-red-500" : ""}`} />
                                  </Button>
                                )}
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => reorder(order)} title="Đặt lại">
                                  <RotateCcw className="h-3.5 w-3.5 text-primary" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
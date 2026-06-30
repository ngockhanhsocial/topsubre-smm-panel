import { useState, useMemo } from "react";
import { safeHtml, htmlToText } from "@/lib/sanitize";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Search, ChevronDown, ChevronUp, Crown, Star, Award, Gem } from "lucide-react";

const formatVND = (n: number) => {
  if (n >= 1000) return new Intl.NumberFormat("vi-VN").format(n);
  return n % 1 === 0 ? String(n) : n.toFixed(1);
};

const rankColors: Record<number, { bg: string; text: string; badge: string; icon: typeof Star }> = {
  0: { bg: "from-amber-400 to-yellow-500", text: "text-amber-700", badge: "bg-amber-100 text-amber-800 border-amber-300", icon: Star },
  1: { bg: "from-violet-500 to-purple-600", text: "text-purple-700", badge: "bg-purple-100 text-purple-800 border-purple-300", icon: Crown },
  2: { bg: "from-rose-500 to-red-600", text: "text-red-700", badge: "bg-red-100 text-red-800 border-red-300", icon: Award },
  3: { bg: "from-indigo-600 to-blue-800", text: "text-indigo-700", badge: "bg-indigo-100 text-indigo-800 border-indigo-300", icon: Gem },
};

const rankPriceBg = [
  "bg-emerald-50 text-emerald-700 border-emerald-200",
  "bg-blue-50 text-blue-700 border-blue-200",
  "bg-amber-50 text-amber-700 border-amber-200",
  "bg-purple-50 text-purple-700 border-purple-200",
];

export default function Pricing() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priceTableOpen, setPriceTableOpen] = useState(true);
  const [rankCardsOpen, setRankCardsOpen] = useState(true);

  const { data: smmSettings } = useQuery({
    queryKey: ["pricing-smm-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("*").in("key", ["pricing_mode", "local_currency", "no_loss_selling"]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
  });

  const pricingMode = smmSettings?.pricing_mode || "per_1000";
  const currencySymbol = smmSettings?.local_currency || "VND";
  const currencyLabel = currencySymbol === "VND" ? "đ" : currencySymbol;
  const noLossSelling = smmSettings?.no_loss_selling === "true";

  const { data: ranks, isLoading: loadingRanks } = useQuery({
    queryKey: ["pricing-ranks"],
    queryFn: async () => {
      const { data } = await supabase
        .from("ranks")
        .select("*")
        .eq("is_active", true)
        .order("min_deposit", { ascending: true });
      return data || [];
    },
  });

  const { data: platforms } = useQuery({
    queryKey: ["pricing-platforms"],
    queryFn: async () => {
      const { data } = await supabase.from("platforms").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
  });

  const { data: categories } = useQuery({
    queryKey: ["pricing-categories"],
    queryFn: async () => {
      const { data } = await supabase.from("categories").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
  });

  const { data: services, isLoading: loadingServices } = useQuery({
    queryKey: ["pricing-services"],
    queryFn: async () => {
      const { data } = await supabase
        .from("services")
        .select("id, category_id, name, description, price_per_1000, min_quantity, max_quantity, provider_service_id, provider_id, is_active, sort_order, created_at, order_mode, enable_reactions, name_color, server_status, server_status_color, reaction_mode, service_type, allow_dripfeed, allow_refill, allow_cancel, avg_completion_time, rank_prices, categories(name, platform_id)")
        .eq("is_active", true)
        .order("sort_order");
      return data || [];
    },
  });

  const { data: userRank } = useQuery({
    queryKey: ["pricing-user-rank", user?.id],
    queryFn: async () => {
      if (!user?.id) return null;
      const { data } = await supabase.rpc("get_user_rank", { p_user_id: user.id });
      return data?.[0] || null;
    },
    enabled: !!user?.id,
  });

  const filteredCategories = useMemo(() => {
    if (!categories) return [];
    if (platformFilter === "all") return categories;
    return categories.filter((c: any) => c.platform_id === platformFilter);
  }, [categories, platformFilter]);

  const filtered = useMemo(() => {
    if (!services) return [];
    let result = services;

    if (platformFilter !== "all") {
      result = result.filter((s: any) => s.categories?.platform_id === platformFilter);
    }
    if (categoryFilter !== "all") {
      result = result.filter((s: any) => s.category_id === categoryFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((s: any) =>
        s.name.toLowerCase().includes(q) ||
        s.provider_service_id?.toLowerCase().includes(q)
      );
    }
    return result;
  }, [services, platformFilter, categoryFilter, search]);

  // Determine which ranks the user can see prices for
  // User can see: own rank + 1 next rank. Top rank sees all.
  const visibleRanks = useMemo(() => {
    if (!ranks || ranks.length === 0) return [];
    const currentRankIndex = ranks.findIndex((r: any) => r.name === userRank?.rank_name);
    // If user has no rank (not logged in or no rank found), they see only rank 0 (first rank)
    if (currentRankIndex === -1) return ranks.slice(0, 1);
    // If user is at the highest rank, they see all
    if (currentRankIndex === ranks.length - 1) return ranks;
    // Otherwise see own rank + next rank
    return ranks.slice(0, currentRankIndex + 2);
  }, [ranks, userRank]);

  const statusLabel = (s: string) => {
    const map: Record<string, { label: string; color: string }> = {
      active: { label: "Hoạt động", color: "text-emerald-600" },
      maintenance: { label: "Bảo trì", color: "text-red-500" },
      slow: { label: "Chậm", color: "text-amber-500" },
      paused: { label: "Ngừng nhận đơn", color: "text-red-600" },
    };
    const cfg = map[s] || { label: s, color: "text-muted-foreground" };
    return <span className={`text-xs font-semibold ${cfg.color}`}>{cfg.label}</span>;
  };

  const calcRankPrice = (basePer1000: number, discountPercent: number) => {
    let discounted = basePer1000 * (1 - discountPercent / 100);
    // No loss selling: floor at 50% of base price
    if (noLossSelling && discounted < basePer1000 * 0.5) {
      discounted = basePer1000 * 0.5;
    }
    return pricingMode === "per_1" ? discounted / 1000 : discounted;
  };

  return (
    <DashboardLayout>
      <div className="space-y-4">
        {/* Pricing Table */}
        <Collapsible open={priceTableOpen} onOpenChange={setPriceTableOpen}>
          <CollapsibleTrigger className="w-full">
            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-bold text-lg cursor-pointer hover:opacity-90 transition-opacity">
              <span>Bảng giá dịch vụ</span>
              {priceTableOpen ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
            </div>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mt-3 bg-card border border-border rounded-xl p-4 space-y-4">
              {/* Filters */}
              <div className="space-y-3">
                <div>
                  <label className="text-sm font-medium text-primary mb-1 block">Tìm kiếm dịch vụ</label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Nhập tên hoặc ID dịch vụ..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-primary mb-1 block">Nền tảng</label>
                  <Select value={platformFilter} onValueChange={(v) => { setPlatformFilter(v); setCategoryFilter("all"); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả nền tảng</SelectItem>
                      {platforms?.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-sm font-medium text-primary mb-1 block">Nhóm dịch vụ</label>
                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả nhóm</SelectItem>
                      {filteredCategories.map((c: any) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Table */}
              <div className="overflow-x-auto border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="font-semibold min-w-[250px]">Tên Dịch Vụ</TableHead>
                      <TableHead className="font-semibold text-center">Ghi chú</TableHead>
                      {visibleRanks.map((rank: any, i: number) => (
                        <TableHead key={rank.id} className="font-semibold text-center min-w-[100px]">
                          {rank.name}
                        </TableHead>
                      ))}
                      <TableHead className="font-semibold text-center">Trạng thái</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loadingServices || loadingRanks ? (
                      Array.from({ length: 8 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell><Skeleton className="h-6 w-full" /></TableCell>
                          <TableCell><Skeleton className="h-6 w-20 mx-auto" /></TableCell>
                          {visibleRanks.map((_, j: number) => (
                            <TableCell key={j}><Skeleton className="h-6 w-16 mx-auto" /></TableCell>
                          ))}
                          <TableCell><Skeleton className="h-6 w-16 mx-auto" /></TableCell>
                        </TableRow>
                      ))
                    ) : filtered.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={visibleRanks.length + 3} className="text-center py-10 text-muted-foreground">
                          Không tìm thấy dịch vụ nào
                        </TableCell>
                      </TableRow>
                    ) : (
                      filtered.map((svc: any) => (
                        <TableRow key={svc.id} className="hover:bg-muted/20">
                          <TableCell>
                            <div>
                              <span className="text-red-500 font-bold text-xs">[{svc.provider_service_id || "—"}]</span>{" "}
                              <span className="font-medium text-sm">{svc.name}</span>
                              <div className="flex gap-2 mt-1">
                                <span className="text-xs">MIN: <span className="text-red-500 font-bold">{new Intl.NumberFormat("vi-VN").format(svc.min_quantity)}</span></span>
                                <span className="text-xs">MAX: <span className="text-emerald-600 font-bold">{new Intl.NumberFormat("vi-VN").format(svc.max_quantity)}</span></span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-center text-sm text-muted-foreground max-w-[150px]">
                            {htmlToText(svc.description)}
                          </TableCell>
                          {visibleRanks.map((rank: any, i: number) => {
                            const price = calcRankPrice(svc.price_per_1000, rank.discount_percent);
                            return (
                              <TableCell key={rank.id} className="text-center">
                                <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold border ${rankPriceBg[i % rankPriceBg.length]}`}>
                                  {formatVND(Math.round(price * 10) / 10)}
                                </span>
                              </TableCell>
                            );
                          })}
                          <TableCell className="text-center">
                            {statusLabel(svc.server_status)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        {/* Rank Cards */}
        <Collapsible open={rankCardsOpen} onOpenChange={setRankCardsOpen}>
          <CollapsibleTrigger className="w-full">
            <div className="flex items-center justify-between px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 text-white font-bold text-lg cursor-pointer hover:opacity-90 transition-opacity">
              <span>Cấp bậc thành viên</span>
              {rankCardsOpen ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
            </div>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {loadingRanks ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <Card key={i}><CardContent className="p-6"><Skeleton className="h-40 w-full" /></CardContent></Card>
                ))
              ) : (
                ranks?.map((rank: any, i: number) => {
                  const colors = rankColors[i] || rankColors[0];
                  const RankIcon = colors.icon;
                  const isCurrentRank = userRank?.rank_name === rank.name;

                  return (
                    <Card key={rank.id} className={`relative overflow-hidden border-2 transition-all hover:shadow-lg ${isCurrentRank ? "border-primary ring-2 ring-primary/20" : "border-border"}`}>
                      {isCurrentRank && (
                        <div className="absolute top-2 right-2">
                          <Badge className="bg-primary text-primary-foreground text-[10px]">Cấp bậc của bạn</Badge>
                        </div>
                      )}
                      <CardContent className="p-6 text-center space-y-3">
                        <div className="flex justify-center">
                          <div className={`w-16 h-16 rounded-full bg-gradient-to-br ${colors.bg} flex items-center justify-center shadow-lg`}>
                            {rank.icon ? (
                              <span className="text-3xl">{rank.icon}</span>
                            ) : (
                              <RankIcon className="h-8 w-8 text-white" />
                            )}
                          </div>
                        </div>

                        <h3 className="text-lg font-bold">{rank.name}</h3>
                        <p className={`text-lg font-bold ${colors.text}`}>
                          {new Intl.NumberFormat("vi-VN").format(rank.min_deposit)}
                          <span className="text-xs font-normal text-muted-foreground ml-1">{currencyLabel}</span>
                        </p>

                        <div className="text-left space-y-1.5 text-sm">
                          {rank.min_deposit === 0 ? (
                            <>
                              <p className="text-muted-foreground">- Cấp độ mặc định</p>
                              <p className="font-semibold italic text-muted-foreground">- Giá không được ưu đãi</p>
                            </>
                          ) : (
                            <>
                              <p className="text-muted-foreground">- Nạp đủ và tự động thăng cấp</p>
                              {rank.description && (
                                <p className="text-primary text-xs" dangerouslySetInnerHTML={safeHtml(rank.description)} />
                              )}
                              {rank.discount_percent > 0 && (
                                <p className="text-emerald-600 font-semibold">
                                  - Giảm giá {rank.discount_percent}% dịch vụ
                                </p>
                              )}
                            </>
                          )}
                        </div>

                        <div className={`w-full py-2.5 rounded-lg bg-gradient-to-r ${colors.bg} text-white font-bold text-sm`}>
                          {rank.name}
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </DashboardLayout>
  );
}

import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Save, Crown, Search, RefreshCw, Eye, EyeOff, Percent, Calculator,
  TrendingUp, DollarSign, Shield, ChevronDown, ChevronUp, Zap, BarChart3,
  AlertTriangle, Settings2, ArrowUpDown, Coins
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface PricingConfigTabProps {
  settings: Record<string, string>;
  setSettings: (s: Record<string, string>) => void;
  saveSetting: (key: string, value: string) => Promise<void>;
  saveMultipleSettings: (keys: string[]) => Promise<void>;
  toast: any;
}

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN").format(Math.round(n));

export default function PricingConfigTab({ settings, setSettings, saveSetting, saveMultipleSettings, toast }: PricingConfigTabProps) {
  const [ranks, setRanks] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [platforms, setPlatforms] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Rank markups
  const [rankMarkups, setRankMarkups] = useState<Record<string, string>>({});

  // Service filters
  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Selected services
  const [selectedServices, setSelectedServices] = useState<Set<string>>(new Set());

  // Bulk action mode
  const [bulkActionMode, setBulkActionMode] = useState<"markup_pct" | "markup_fixed" | "set_price" | "decrease_pct" | "decrease_fixed">("markup_pct");
  const [bulkActionValue, setBulkActionValue] = useState("0");

  // Price simulator
  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [simServiceId, setSimServiceId] = useState("");
  const [simQuantity, setSimQuantity] = useState("1000");

  // Auto pricing rules
  const [autoRulesOpen, setAutoRulesOpen] = useState(false);

  // Exchange rate
  const [exchangeRateOpen, setExchangeRateOpen] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    const [ranksRes, servicesRes, platformsRes, categoriesRes] = await Promise.all([
      supabase.from("ranks").select("*").eq("is_active", true).order("min_deposit", { ascending: true }),
      supabase.from("services").select("id, category_id, name, description, price_per_1000, min_quantity, max_quantity, provider_service_id, provider_id, is_active, sort_order, created_at, order_mode, enable_reactions, name_color, server_status, server_status_color, reaction_mode, service_type, allow_dripfeed, allow_refill, allow_cancel, avg_completion_time, rank_prices, categories(name, platform_id)").order("sort_order"),
      supabase.from("platforms").select("*").eq("is_active", true).order("sort_order"),
      supabase.from("categories").select("*").eq("is_active", true).order("sort_order"),
    ]);
    setRanks(ranksRes.data || []);
    setServices(servicesRes.data || []);
    setPlatforms(platformsRes.data || []);
    setCategories(categoriesRes.data || []);

    const markups: Record<string, string> = {};
    (ranksRes.data || []).forEach((r: any) => {
      markups[r.id] = String(r.discount_percent || 0);
    });
    setRankMarkups(markups);
    setLoading(false);
  };

  const filteredCategories = useMemo(() => {
    if (platformFilter === "all") return categories;
    return categories.filter((c: any) => c.platform_id === platformFilter);
  }, [categories, platformFilter]);

  const filteredServices = useMemo(() => {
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

  const toggleSelectAll = () => {
    if (selectedServices.size === filteredServices.length) {
      setSelectedServices(new Set());
    } else {
      setSelectedServices(new Set(filteredServices.map((s: any) => s.id)));
    }
  };

  const toggleService = (id: string) => {
    const next = new Set(selectedServices);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelectedServices(next);
  };

  // Save rank discount percentages
  const saveRankMarkups = async () => {
    setSaving(true);
    try {
      for (const rank of ranks) {
        const newDiscount = parseFloat(rankMarkups[rank.id]) || 0;
        await supabase.from("ranks").update({ discount_percent: newDiscount }).eq("id", rank.id);
      }
      toast({ title: "✅ Đã cập nhật % giảm giá theo cấp bậc!" });
    } catch {
      toast({ title: "Lỗi", description: "Không thể lưu", variant: "destructive" });
    }
    setSaving(false);
  };

  // Bulk toggle visibility for selected services
  const bulkToggleVisibility = async (visible: boolean) => {
    if (selectedServices.size === 0) {
      toast({ title: "Chưa chọn dịch vụ nào", variant: "destructive" });
      return;
    }
    setSaving(true);
    const ids = Array.from(selectedServices);
    const { error } = await supabase.from("services").update({ is_active: visible }).in("id", ids);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      toast({ title: `✅ Đã ${visible ? "bật" : "tắt"} ${ids.length} dịch vụ` });
      fetchData();
      setSelectedServices(new Set());
    }
    setSaving(false);
  };

  // Advanced bulk price action
  const applyBulkPriceAction = async () => {
    if (selectedServices.size === 0) {
      toast({ title: "Chưa chọn dịch vụ nào", variant: "destructive" });
      return;
    }
    const value = parseFloat(bulkActionValue) || 0;
    if (value === 0 && bulkActionMode !== "set_price") {
      toast({ title: "Vui lòng nhập giá trị", variant: "destructive" });
      return;
    }
    setSaving(true);
    const ids = Array.from(selectedServices);
    const selectedSvcs = services.filter((s: any) => ids.includes(s.id));
    let updated = 0;
    const minMargin = parseFloat(settings.min_profit_margin || "0");
    const roundTo = parseInt(settings.price_rounding || "1");

    for (const svc of selectedSvcs) {
      let newPrice = svc.price_per_1000;
      switch (bulkActionMode) {
        case "markup_pct":
          newPrice = svc.price_per_1000 * (1 + value / 100);
          break;
        case "markup_fixed":
          newPrice = svc.price_per_1000 + value;
          break;
        case "set_price":
          newPrice = value;
          break;
        case "decrease_pct":
          newPrice = svc.price_per_1000 * (1 - value / 100);
          break;
        case "decrease_fixed":
          newPrice = svc.price_per_1000 - value;
          break;
      }

      // Apply minimum margin if set
      if (minMargin > 0 && svc.price_per_1000 > 0) {
        const minPrice = svc.price_per_1000 * (1 + minMargin / 100);
        if (newPrice < minPrice) newPrice = minPrice;
      }

      // Apply rounding
      if (roundTo > 1) {
        newPrice = Math.ceil(newPrice / roundTo) * roundTo;
      }

      newPrice = Math.max(0, Math.round(newPrice * 100) / 100);
      const { error } = await supabase.from("services").update({ price_per_1000: newPrice }).eq("id", svc.id);
      if (!error) updated++;
    }

    const actionLabels: Record<string, string> = {
      markup_pct: `+${value}%`,
      markup_fixed: `+${formatVND(value)}`,
      set_price: `= ${formatVND(value)}`,
      decrease_pct: `-${value}%`,
      decrease_fixed: `-${formatVND(value)}`,
    };
    toast({ title: `✅ Đã áp dụng ${actionLabels[bulkActionMode]} cho ${updated} dịch vụ` });
    fetchData();
    setSelectedServices(new Set());
    setSaving(false);
  };

  // Price simulator calculation
  const simService = services.find((s: any) => s.id === simServiceId);
  const simResults = useMemo(() => {
    if (!simService || !ranks.length) return [];
    const qty = parseInt(simQuantity) || 1000;
    const exchangeRate = parseFloat(settings.exchange_rate || "1");
    const pricingMode = settings.pricing_mode || "per_1000";

    return ranks.map((rank: any) => {
      const discount = parseFloat(rankMarkups[rank.id]) || rank.discount_percent || 0;
      let pricePerUnit = simService.price_per_1000 * (1 - discount / 100);

      // Apply no-loss selling
      if (settings.no_loss_selling === "true" && pricePerUnit < simService.price_per_1000 * 0.5) {
        pricePerUnit = simService.price_per_1000 * 0.5;
      }

      const totalCost = (pricePerUnit / 1000) * qty;
      const baseCost = (simService.price_per_1000 / 1000) * qty;
      const savings = baseCost - totalCost;

      return {
        rank,
        pricePerUnit: pricingMode === "per_1" ? pricePerUnit / 1000 : pricePerUnit,
        totalCost,
        savings,
        discount,
      };
    });
  }, [simService, simQuantity, ranks, rankMarkups, settings]);

  // Stats
  const stats = useMemo(() => {
    const activeCount = services.filter(s => s.is_active).length;
    const totalCount = services.length;
    const avgPrice = totalCount > 0 ? services.reduce((sum, s) => sum + (s.price_per_1000 || 0), 0) / totalCount : 0;
    const maxDiscount = ranks.length > 0 ? Math.max(...ranks.map(r => r.discount_percent || 0)) : 0;
    return { activeCount, totalCount, avgPrice, maxDiscount };
  }, [services, ranks]);

  return (
    <div className="space-y-4">
      {/* Stats Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-primary">{stats.activeCount}</div>
            <p className="text-[10px] text-muted-foreground">Dịch vụ đang bật</p>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-foreground">{stats.totalCount}</div>
            <p className="text-[10px] text-muted-foreground">Tổng dịch vụ</p>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-emerald-600">{formatVND(stats.avgPrice)}</div>
            <p className="text-[10px] text-muted-foreground">Giá TB /1000</p>
          </CardContent>
        </Card>
        <Card className="border-border/50">
          <CardContent className="p-3 text-center">
            <div className="text-2xl font-bold text-amber-600">{stats.maxDiscount}%</div>
            <p className="text-[10px] text-muted-foreground">Giảm tối đa</p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="ranks" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="ranks" className="gap-1 text-xs"><Crown className="h-3.5 w-3.5" /> Cấp bậc</TabsTrigger>
          <TabsTrigger value="services" className="gap-1 text-xs"><Percent className="h-3.5 w-3.5" /> Dịch vụ</TabsTrigger>
          <TabsTrigger value="simulator" className="gap-1 text-xs"><Calculator className="h-3.5 w-3.5" /> Mô phỏng</TabsTrigger>
          <TabsTrigger value="rules" className="gap-1 text-xs"><Settings2 className="h-3.5 w-3.5" /> Quy tắc</TabsTrigger>
        </TabsList>

        {/* TAB 1: Rank Discounts */}
        <TabsContent value="ranks" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Crown className="h-4 w-4 text-primary" /> Giảm giá theo cấp bậc
              </CardTitle>
              <CardDescription>
                Giá bán = Giá gốc × (1 - %giảm/100). Áp dụng tự động theo cấp bậc người dùng.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                <p className="text-xs text-primary flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                  Phần trăm giảm giá từ 0 (không giảm) đến 100 (miễn phí). Thay đổi áp dụng ngay cho tất cả dịch vụ.
                </p>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-14 w-full" />)}
                </div>
              ) : (
                <div className="space-y-3">
                  {ranks.map((rank: any, i: number) => {
                    const discount = parseFloat(rankMarkups[rank.id]) || 0;
                    const examplePrice = 100000;
                    const finalPrice = examplePrice * (1 - discount / 100);
                    const bgColors = ["bg-amber-50 dark:bg-amber-950/30", "bg-purple-50 dark:bg-purple-950/30", "bg-rose-50 dark:bg-rose-950/30", "bg-indigo-50 dark:bg-indigo-950/30"];

                    return (
                      <div key={rank.id} className={`p-3 rounded-lg border ${bgColors[i % bgColors.length]}`}>
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-2 min-w-0">
                            {rank.icon && <span className="text-xl">{rank.icon}</span>}
                            <div>
                              <span className="text-sm font-bold">{rank.name}</span>
                              {rank.min_deposit > 0 && (
                                <p className="text-[10px] text-muted-foreground">
                                  Nạp ≥ {formatVND(rank.min_deposit)}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center gap-1.5">
                              <Input
                                type="number"
                                min={0}
                                max={100}
                                value={rankMarkups[rank.id] || "0"}
                                onChange={(e) => setRankMarkups({ ...rankMarkups, [rank.id]: e.target.value })}
                                className="w-20 h-8 text-sm text-center"
                              />
                              <span className="text-sm font-medium text-muted-foreground">%</span>
                            </div>

                            <Tooltip>
                              <TooltipTrigger>
                                <Badge variant="outline" className="text-[10px] whitespace-nowrap">
                                  VD: {formatVND(examplePrice)} → {formatVND(finalPrice)}
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>Ví dụ: Giá gốc {formatVND(examplePrice)}/1000 → Giá bán {formatVND(finalPrice)}/1000</p>
                                <p>Tiết kiệm: {formatVND(examplePrice - finalPrice)} ({discount}%)</p>
                              </TooltipContent>
                            </Tooltip>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <Button onClick={saveRankMarkups} disabled={saving} className="gap-2 w-full sm:w-auto">
                <Save className="h-4 w-4" /> Lưu giảm giá cấp bậc
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 2: Service Price Management */}
        <TabsContent value="services" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    <Percent className="h-4 w-4 text-primary" /> Chỉnh giá dịch vụ hàng loạt
                  </CardTitle>
                  <CardDescription>Chọn dịch vụ và áp dụng thay đổi giá nhanh chóng</CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={fetchData} disabled={loading} className="gap-1.5">
                  <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> Làm mới
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Bulk action bar */}
              {selectedServices.size > 0 && (
                <div className="p-3 rounded-xl border-2 border-primary/30 bg-primary/5 space-y-3 animate-in fade-in-0 slide-in-from-top-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge className="bg-primary text-primary-foreground gap-1">
                      <Checkbox checked className="h-3 w-3" />
                      {selectedServices.size} đã chọn
                    </Badge>
                  </div>

                  {/* Price action */}
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">Hành động</Label>
                      <Select value={bulkActionMode} onValueChange={(v: any) => setBulkActionMode(v)}>
                        <SelectTrigger className="w-44 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="markup_pct">➕ Tăng theo %</SelectItem>
                          <SelectItem value="markup_fixed">➕ Tăng cố định</SelectItem>
                          <SelectItem value="decrease_pct">➖ Giảm theo %</SelectItem>
                          <SelectItem value="decrease_fixed">➖ Giảm cố định</SelectItem>
                          <SelectItem value="set_price">🎯 Đặt giá cố định</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-[10px] text-muted-foreground">
                        {bulkActionMode.includes("pct") ? "Phần trăm (%)" : "Giá trị (VND)"}
                      </Label>
                      <Input
                        type="number"
                        value={bulkActionValue}
                        onChange={(e) => setBulkActionValue(e.target.value)}
                        className="w-28 h-8 text-xs"
                        placeholder="0"
                      />
                    </div>
                    <Button size="sm" onClick={applyBulkPriceAction} disabled={saving} className="h-8 text-xs gap-1">
                      <Zap className="h-3 w-3" /> Áp dụng
                    </Button>
                  </div>

                  {/* Visibility */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-muted-foreground">Hiển thị:</span>
                    <Button size="sm" variant="default" onClick={() => bulkToggleVisibility(true)} disabled={saving} className="h-7 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700">
                      <Eye className="h-3 w-3" /> Bật
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => bulkToggleVisibility(false)} disabled={saving} className="h-7 text-xs gap-1">
                      <EyeOff className="h-3 w-3" /> Tắt
                    </Button>
                  </div>
                </div>
              )}

              {/* Filters */}
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Tìm kiếm</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Tên hoặc ID dịch vụ..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="pl-9 h-9 text-sm"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Nền tảng</Label>
                  <Select value={platformFilter} onValueChange={(v) => { setPlatformFilter(v); setCategoryFilter("all"); }}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả</SelectItem>
                      {platforms.map((p: any) => (
                        <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Nhóm</Label>
                  <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả</SelectItem>
                      {filteredCategories.map((c: any) => (
                        <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Service table */}
              <div className="overflow-x-auto border rounded-lg max-h-[500px] overflow-y-auto">
                <Table>
                  <TableHeader className="sticky top-0 bg-card z-10">
                    <TableRow className="bg-muted/30">
                      <TableHead className="w-10">
                        <Checkbox
                          checked={filteredServices.length > 0 && selectedServices.size === filteredServices.length}
                          onCheckedChange={toggleSelectAll}
                        />
                      </TableHead>
                      <TableHead className="font-semibold min-w-[250px]">Dịch vụ</TableHead>
                      <TableHead className="font-semibold text-center">Giá /1000</TableHead>
                      {ranks.slice(0, 3).map((rank: any) => (
                        <TableHead key={rank.id} className="font-semibold text-center text-xs min-w-[80px]">
                          {rank.icon && <span className="mr-0.5">{rank.icon}</span>}
                          {rank.name}
                        </TableHead>
                      ))}
                      <TableHead className="font-semibold text-center">Trạng thái</TableHead>
                      <TableHead className="font-semibold text-center w-14">Bật</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      Array.from({ length: 8 }).map((_, i) => (
                        <TableRow key={i}>
                          <TableCell><Skeleton className="h-4 w-4" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-full" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-16 mx-auto" /></TableCell>
                          {ranks.slice(0, 3).map((_, j) => (
                            <TableCell key={j}><Skeleton className="h-5 w-14 mx-auto" /></TableCell>
                          ))}
                          <TableCell><Skeleton className="h-5 w-16 mx-auto" /></TableCell>
                          <TableCell><Skeleton className="h-5 w-10 mx-auto" /></TableCell>
                        </TableRow>
                      ))
                    ) : filteredServices.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5 + Math.min(ranks.length, 3)} className="text-center py-10 text-muted-foreground">
                          Không tìm thấy dịch vụ
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredServices.map((svc: any) => (
                        <TableRow key={svc.id} className={`hover:bg-muted/20 ${selectedServices.has(svc.id) ? "bg-primary/5" : ""}`}>
                          <TableCell>
                            <Checkbox
                              checked={selectedServices.has(svc.id)}
                              onCheckedChange={() => toggleService(svc.id)}
                            />
                          </TableCell>
                          <TableCell>
                            <div>
                              <span className="text-destructive font-bold text-[10px]">[{svc.provider_service_id || "—"}]</span>{" "}
                              <span className="font-medium text-xs">{svc.name}</span>
                              <div className="flex gap-2 mt-0.5">
                                <span className="text-[10px] text-muted-foreground">
                                  {new Intl.NumberFormat("vi-VN").format(svc.min_quantity)} - {new Intl.NumberFormat("vi-VN").format(svc.max_quantity)}
                                </span>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className="text-sm font-bold text-primary">
                              {formatVND(svc.price_per_1000)}
                            </span>
                          </TableCell>
                          {ranks.slice(0, 3).map((rank: any) => {
                            const discount = rank.discount_percent || 0;
                            const rankPrice = svc.price_per_1000 * (1 - discount / 100);
                            return (
                              <TableCell key={rank.id} className="text-center">
                                <span className="text-xs font-semibold text-muted-foreground">
                                  {formatVND(rankPrice)}
                                </span>
                              </TableCell>
                            );
                          })}
                          <TableCell className="text-center">
                            <Badge variant={svc.server_status === "active" ? "default" : "destructive"} className="text-[10px]">
                              {svc.server_status === "active" ? "OK" : svc.server_status === "maintenance" ? "Bảo trì" : svc.server_status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-center">
                            <Switch
                              checked={svc.is_active}
                              onCheckedChange={async (v) => {
                                await supabase.from("services").update({ is_active: v }).eq("id", svc.id);
                                fetchData();
                              }}
                            />
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Tổng: {filteredServices.length} dịch vụ {selectedServices.size > 0 && `(${selectedServices.size} đã chọn)`}</span>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 3: Price Simulator */}
        <TabsContent value="simulator" className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Calculator className="h-4 w-4 text-primary" /> Mô phỏng tính giá
              </CardTitle>
              <CardDescription>
                Chọn dịch vụ và số lượng để xem giá theo từng cấp bậc trước khi áp dụng
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Chọn dịch vụ</Label>
                  <Select value={simServiceId} onValueChange={setSimServiceId}>
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="-- Chọn dịch vụ --" />
                    </SelectTrigger>
                    <SelectContent className="max-h-[300px]">
                      {services.filter(s => s.is_active).map((s: any) => (
                        <SelectItem key={s.id} value={s.id} className="text-xs">
                          [{s.provider_service_id || "—"}] {s.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Số lượng</Label>
                  <Input
                    type="number"
                    value={simQuantity}
                    onChange={(e) => setSimQuantity(e.target.value)}
                    className="h-9"
                    min={1}
                  />
                </div>
              </div>

              {simService && (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-muted/50 border">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold">{simService.name}</span>
                      <Badge variant="outline">Giá gốc: {formatVND(simService.price_per_1000)}/1000</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      SL: {new Intl.NumberFormat("vi-VN").format(simService.min_quantity)} - {new Intl.NumberFormat("vi-VN").format(simService.max_quantity)} | 
                      Mode: {simService.order_mode} | 
                      ID: {simService.provider_service_id || "N/A"}
                    </div>
                  </div>

                  <div className="overflow-x-auto border rounded-lg">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30">
                          <TableHead className="font-semibold">Cấp bậc</TableHead>
                          <TableHead className="font-semibold text-center">Giảm giá</TableHead>
                          <TableHead className="font-semibold text-center">Giá /1000</TableHead>
                          <TableHead className="font-semibold text-center">Tổng ({formatVND(parseInt(simQuantity) || 0)} SL)</TableHead>
                          <TableHead className="font-semibold text-center">Tiết kiệm</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {simResults.map(({ rank, pricePerUnit, totalCost, savings, discount }) => (
                          <TableRow key={rank.id}>
                            <TableCell>
                              <div className="flex items-center gap-1.5">
                                {rank.icon && <span>{rank.icon}</span>}
                                <span className="font-medium text-sm">{rank.name}</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-center">
                              <Badge variant={discount > 0 ? "default" : "secondary"} className="text-xs">
                                {discount}%
                              </Badge>
                            </TableCell>
                            <TableCell className="text-center font-bold text-sm text-primary">
                              {formatVND(pricePerUnit)}
                            </TableCell>
                            <TableCell className="text-center font-semibold text-sm">
                              {formatVND(totalCost)}
                            </TableCell>
                            <TableCell className="text-center">
                              {savings > 0 ? (
                                <span className="text-emerald-600 font-semibold text-sm">
                                  -{formatVND(savings)}
                                </span>
                              ) : (
                                <span className="text-muted-foreground text-xs">—</span>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {!simServiceId && (
                <div className="text-center py-10 text-muted-foreground">
                  <Calculator className="h-10 w-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">Chọn dịch vụ để bắt đầu mô phỏng</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* TAB 4: Auto Pricing Rules */}
        <TabsContent value="rules" className="space-y-4">
          {/* General Config */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-primary" /> Cấu hình chung
              </CardTitle>
              <CardDescription>Cài đặt hiển thị và quy tắc bảo vệ giá</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                <div>
                  <Label className="text-sm font-medium">Hiển thị bảng giá ở menu</Label>
                  <p className="text-[10px] text-muted-foreground">Ẩn/hiện mục "Bảng giá" trong sidebar</p>
                </div>
                <Switch
                  checked={settings.show_pricing_page !== "false"}
                  onCheckedChange={(v) => {
                    setSettings({ ...settings, show_pricing_page: v ? "true" : "false" });
                    saveSetting("show_pricing_page", v ? "true" : "false");
                  }}
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border bg-muted/30">
                <div>
                  <Label className="text-sm font-medium">Bảng giá trên Landing Page</Label>
                  <p className="text-[10px] text-muted-foreground">Hiện bảng giá cho khách chưa đăng nhập</p>
                </div>
                <Switch
                  checked={settings.show_pricing_landing === "true"}
                  onCheckedChange={(v) => {
                    setSettings({ ...settings, show_pricing_landing: v ? "true" : "false" });
                    saveSetting("show_pricing_landing", v ? "true" : "false");
                  }}
                />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border bg-destructive/5 border-destructive/20">
                <div>
                  <Label className="text-sm font-medium flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-destructive" />
                    Không bán lỗ
                    <Badge variant="outline" className="text-[10px] text-destructive border-destructive">Quan trọng</Badge>
                  </Label>
                  <p className="text-[10px] text-muted-foreground">Giá bán không thấp hơn 50% giá gốc dù có giảm giá cấp bậc</p>
                </div>
                <Switch
                  checked={settings.no_loss_selling === "true"}
                  onCheckedChange={(v) => {
                    setSettings({ ...settings, no_loss_selling: v ? "true" : "false" });
                    saveSetting("no_loss_selling", v ? "true" : "false");
                  }}
                />
              </div>
            </CardContent>
          </Card>

          {/* Advanced Rules */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Zap className="h-4 w-4 text-primary" /> Quy tắc tính giá nâng cao
              </CardTitle>
              <CardDescription>Thiết lập quy tắc tự động bảo vệ lợi nhuận</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label className="text-xs font-medium flex items-center gap-1">
                    <TrendingUp className="h-3.5 w-3.5 text-emerald-600" />
                    Lợi nhuận tối thiểu (%)
                  </Label>
                  <p className="text-[10px] text-muted-foreground">Khi chỉnh giá hàng loạt, giá mới không giảm dưới mức này so với giá gốc</p>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={settings.min_profit_margin || "0"}
                    onChange={(e) => setSettings({ ...settings, min_profit_margin: e.target.value })}
                    className="h-9"
                    placeholder="0"
                  />
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => saveSetting("min_profit_margin", settings.min_profit_margin || "0")}
                    className="text-xs h-7 gap-1"
                  >
                    <Save className="h-3 w-3" /> Lưu
                  </Button>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-medium flex items-center gap-1">
                    <ArrowUpDown className="h-3.5 w-3.5 text-blue-600" />
                    Làm tròn giá (VND)
                  </Label>
                  <p className="text-[10px] text-muted-foreground">Giá sẽ được làm tròn lên bội số này (VD: 100 → 1.200 thay vì 1.153)</p>
                  <Select
                    value={settings.price_rounding || "1"}
                    onValueChange={(v) => {
                      setSettings({ ...settings, price_rounding: v });
                      saveSetting("price_rounding", v);
                    }}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Không làm tròn</SelectItem>
                      <SelectItem value="10">Làm tròn 10đ</SelectItem>
                      <SelectItem value="50">Làm tròn 50đ</SelectItem>
                      <SelectItem value="100">Làm tròn 100đ</SelectItem>
                      <SelectItem value="500">Làm tròn 500đ</SelectItem>
                      <SelectItem value="1000">Làm tròn 1.000đ</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Separator />

              <div className="space-y-1.5">
                <Label className="text-xs font-medium flex items-center gap-1">
                  <Coins className="h-3.5 w-3.5 text-amber-600" />
                  Tỷ giá quy đổi (USD → VND)
                </Label>
                <p className="text-[10px] text-muted-foreground">
                  Tỷ giá dùng để quy đổi khi import giá từ nhà cung cấp quốc tế (1 USD = ? VND)
                </p>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    value={settings.exchange_rate || "25000"}
                    onChange={(e) => setSettings({ ...settings, exchange_rate: e.target.value })}
                    className="h-9 max-w-[200px]"
                    placeholder="25000"
                  />
                  <span className="text-xs text-muted-foreground">VND/USD</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => saveSetting("exchange_rate", settings.exchange_rate || "25000")}
                    className="text-xs h-7 gap-1"
                  >
                    <Save className="h-3 w-3" /> Lưu
                  </Button>
                </div>
              </div>

              <Separator />

              <div className="space-y-1.5">
                <Label className="text-xs font-medium flex items-center gap-1">
                  <DollarSign className="h-3.5 w-3.5 text-primary" />
                  Chế độ hiển thị giá
                </Label>
                <p className="text-[10px] text-muted-foreground">
                  Chọn cách hiển thị giá cho khách hàng
                </p>
                <Select
                  value={settings.pricing_mode || "per_1000"}
                  onValueChange={(v) => {
                    setSettings({ ...settings, pricing_mode: v });
                    saveSetting("pricing_mode", v);
                  }}
                >
                  <SelectTrigger className="h-9 max-w-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="per_1000">Giá /1.000 đơn vị</SelectItem>
                    <SelectItem value="per_1">Giá /1 đơn vị</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium flex items-center gap-1">
                  <Coins className="h-3.5 w-3.5 text-primary" />
                  Đơn vị tiền tệ
                </Label>
                <Select
                  value={settings.local_currency || "VND"}
                  onValueChange={(v) => {
                    setSettings({ ...settings, local_currency: v });
                    saveSetting("local_currency", v);
                  }}
                >
                  <SelectTrigger className="h-9 max-w-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="VND">VND (₫)</SelectItem>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

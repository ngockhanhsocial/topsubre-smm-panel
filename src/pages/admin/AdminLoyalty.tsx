import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Star, Gift, TrendingUp, ArrowDownRight, ArrowUpRight, Coins, Search,
  Save, Settings, Users, Loader2, Trash2, Plus, RefreshCw
} from "lucide-react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const formatVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

export default function AdminLoyalty() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Settings state
  const [saving, setSaving] = useState(false);
  const [pointsRate, setPointsRate] = useState("1");
  const [redeemRate, setRedeemRate] = useState("10");
  const [minRedeem, setMinRedeem] = useState("100");
  const [enabled, setEnabled] = useState(true);

  // Adjust dialog
  const [adjustDialog, setAdjustDialog] = useState(false);
  const [adjustUserId, setAdjustUserId] = useState("");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustType, setAdjustType] = useState<"add" | "deduct">("add");
  const [adjustReason, setAdjustReason] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  // Clear confirm
  const [clearConfirm, setClearConfirm] = useState(false);

  // Search & filter
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");

  // Fetch settings
  const { data: settings, isLoading: settingsLoading } = useQuery({
    queryKey: ["admin-loyalty-settings"],
    queryFn: async () => {
      const keys = ["loyalty_points_rate", "loyalty_redeem_rate", "loyalty_min_redeem", "loyalty_enabled"];
      const { data } = await supabase.from("site_settings").select("key, value").in("key", keys);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      setPointsRate(map.loyalty_points_rate || "1");
      setRedeemRate(map.loyalty_redeem_rate || "10");
      setMinRedeem(map.loyalty_min_redeem || "100");
      setEnabled(map.loyalty_enabled !== "false");
      return map;
    },
  });

  // Fetch all loyalty records with profiles
  const { data: allRecords = [], isLoading: recordsLoading } = useQuery({
    queryKey: ["admin-loyalty-records"],
    queryFn: async () => {
      const { data } = await supabase
        .from("loyalty_points")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500);
      return data || [];
    },
  });

  // Fetch profiles for user lookup
  const { data: profiles = [] } = useQuery({
    queryKey: ["admin-loyalty-profiles"],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("user_id, username, total_points, balance");
      return data || [];
    },
  });

  const profileMap = useMemo(() => {
    const m: Record<string, any> = {};
    profiles.forEach((p: any) => { m[p.user_id] = p; });
    return m;
  }, [profiles]);

  // Stats
  const stats = useMemo(() => {
    const totalEarned = allRecords.filter(r => r.type === "earn").reduce((s, r) => s + r.points, 0);
    const totalRedeemed = Math.abs(allRecords.filter(r => r.type === "redeem").reduce((s, r) => s + r.points, 0));
    const totalAdjusted = allRecords.filter(r => r.type === "admin_adjust").reduce((s, r) => s + r.points, 0);
    const activeUsers = new Set(allRecords.map(r => r.user_id)).size;
    return { totalEarned, totalRedeemed, totalAdjusted, activeUsers };
  }, [allRecords]);

  // Filtered records
  const filtered = useMemo(() => {
    return allRecords.filter((r: any) => {
      const profile = profileMap[r.user_id];
      const matchSearch = !search ||
        profile?.username?.toLowerCase().includes(search.toLowerCase()) ||
        r.description?.toLowerCase().includes(search.toLowerCase()) ||
        r.user_id.includes(search);
      const matchType = typeFilter === "all" || r.type === typeFilter;
      return matchSearch && matchType;
    });
  }, [allRecords, search, typeFilter, profileMap]);

  // Save settings
  const saveSettings = async () => {
    setSaving(true);
    const pairs = [
      { key: "loyalty_points_rate", value: pointsRate },
      { key: "loyalty_redeem_rate", value: redeemRate },
      { key: "loyalty_min_redeem", value: minRedeem },
      { key: "loyalty_enabled", value: enabled ? "true" : "false" },
    ];
    for (const p of pairs) {
      await supabase.from("site_settings").upsert(p, { onConflict: "key" });
    }
    toast({ title: "Đã lưu cài đặt điểm thưởng" });
    queryClient.invalidateQueries({ queryKey: ["admin-loyalty-settings"] });
    setSaving(false);
  };

  // Adjust points for user
  const handleAdjust = async () => {
    if (!adjustUserId || !adjustAmount) return;
    setAdjusting(true);
    try {
      const amount = parseInt(adjustAmount);
      if (isNaN(amount) || amount <= 0) throw new Error("Số điểm không hợp lệ");

      const actualAmount = adjustType === "deduct" ? -amount : amount;
      const profile = profileMap[adjustUserId];
      if (!profile) throw new Error("Không tìm thấy người dùng");

      // Insert loyalty record
      const { error: insertErr } = await supabase.from("loyalty_points").insert({
        user_id: adjustUserId,
        points: actualAmount,
        type: "admin_adjust",
        description: adjustReason || (adjustType === "add" ? `Admin cộng ${amount} điểm` : `Admin trừ ${amount} điểm`),
      });
      if (insertErr) throw insertErr;

      // Update profile total
      const newTotal = Math.max(0, (profile.total_points || 0) + actualAmount);
      const { error: updateErr } = await supabase
        .from("profiles")
        .update({ total_points: newTotal })
        .eq("user_id", adjustUserId);
      if (updateErr) throw updateErr;

      toast({ title: `Đã ${adjustType === "add" ? "cộng" : "trừ"} ${amount} điểm cho ${profile.username}` });
      setAdjustDialog(false);
      setAdjustAmount("");
      setAdjustReason("");
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-records"] });
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-profiles"] });
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    }
    setAdjusting(false);
  };

  // Clear all expired/old records (older than 90 days)
  const handleClearOld = async () => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 90);
    const { error } = await supabase
      .from("loyalty_points")
      .delete()
      .lt("created_at", cutoff.toISOString());
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Đã xóa bản ghi cũ hơn 90 ngày" });
      queryClient.invalidateQueries({ queryKey: ["admin-loyalty-records"] });
    }
    setClearConfirm(false);
  };

  return (
    <AdminLayout>
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Star className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Quản lý Điểm thưởng</h1>
              <p className="text-xs text-muted-foreground">Cấu hình và quản lý chương trình loyalty</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setClearConfirm(true)} className="gap-1.5 text-xs">
              <Trash2 className="h-3.5 w-3.5" /> Dọn dẹp
            </Button>
            <Button variant="outline" size="sm" onClick={() => {
              queryClient.invalidateQueries({ queryKey: ["admin-loyalty-records"] });
              queryClient.invalidateQueries({ queryKey: ["admin-loyalty-profiles"] });
            }} className="gap-1.5 text-xs">
              <RefreshCw className="h-3.5 w-3.5" /> Làm mới
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Tổng tích lũy", value: stats.totalEarned.toLocaleString("vi-VN"), icon: ArrowUpRight, color: "text-green-500" },
            { label: "Đã đổi thưởng", value: stats.totalRedeemed.toLocaleString("vi-VN"), icon: ArrowDownRight, color: "text-orange-500" },
            { label: "Admin điều chỉnh", value: stats.totalAdjusted.toLocaleString("vi-VN"), icon: Settings, color: "text-blue-500" },
            { label: "Người dùng tham gia", value: stats.activeUsers.toString(), icon: Users, color: "text-purple-500" },
          ].map((s, i) => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-1">
                  <s.icon className={`h-4 w-4 ${s.color}`} />
                  <span className="text-xs text-muted-foreground">{s.label}</span>
                </div>
                <p className="text-xl font-bold">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Settings Card */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Settings className="h-4 w-4 text-primary" /> Cài đặt chương trình
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {settingsLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <Label className="font-medium">Kích hoạt chương trình</Label>
                    <p className="text-xs text-muted-foreground">Bật/tắt tính năng điểm thưởng</p>
                  </div>
                  <Switch checked={enabled} onCheckedChange={setEnabled} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label className="text-xs">Điểm / 1.000₫ chi tiêu</Label>
                    <Input type="number" value={pointsRate} onChange={(e) => setPointsRate(e.target.value)} min="0.1" step="0.1" />
                  </div>
                  <div>
                    <Label className="text-xs">Giá trị quy đổi (₫/điểm)</Label>
                    <Input type="number" value={redeemRate} onChange={(e) => setRedeemRate(e.target.value)} min="1" />
                  </div>
                  <div>
                    <Label className="text-xs">Tối thiểu đổi thưởng (điểm)</Label>
                    <Input type="number" value={minRedeem} onChange={(e) => setMinRedeem(e.target.value)} min="1" />
                  </div>
                </div>
                <Button onClick={saveSettings} disabled={saving} className="gap-2">
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  Lưu cài đặt
                </Button>
              </>
            )}
          </CardContent>
        </Card>

        {/* User Points Table */}
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" /> Bảng điểm người dùng
              </CardTitle>
              <Button size="sm" onClick={() => setAdjustDialog(true)} className="gap-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" /> Điều chỉnh điểm
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {/* Top users by points */}
            {profiles.filter((p: any) => p.total_points > 0).length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">Chưa có người dùng nào có điểm thưởng</p>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {profiles
                  .filter((p: any) => p.total_points > 0)
                  .sort((a: any, b: any) => b.total_points - a.total_points)
                  .slice(0, 20)
                  .map((p: any) => (
                    <div key={p.user_id} className="flex items-center justify-between p-3 rounded-lg border hover:bg-muted/30 transition-colors">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">
                          {p.username?.charAt(0)?.toUpperCase() || "?"}
                        </div>
                        <div>
                          <p className="text-sm font-medium">{p.username || "—"}</p>
                          <p className="text-[10px] text-muted-foreground font-mono">{p.user_id.slice(0, 8)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="gap-1">
                          <Coins className="h-3 w-3" />
                          {p.total_points?.toLocaleString("vi-VN")} điểm
                        </Badge>
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => {
                          setAdjustUserId(p.user_id);
                          setAdjustDialog(true);
                        }}>
                          Điều chỉnh
                        </Button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Activity Log */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-primary" /> Lịch sử giao dịch điểm
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 mb-4">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Tìm theo tên, mô tả..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
              </div>
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả</SelectItem>
                  <SelectItem value="earn">Tích điểm</SelectItem>
                  <SelectItem value="redeem">Đổi thưởng</SelectItem>
                  <SelectItem value="admin_adjust">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {recordsLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
              </div>
            ) : filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Không có bản ghi nào</p>
            ) : (
              <ScrollArea className="max-h-[500px]">
                <div className="space-y-1.5">
                  {filtered.map((r: any) => {
                    const profile = profileMap[r.user_id];
                    return (
                      <div key={r.id} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/30 transition-colors">
                        <div className={`h-8 w-8 rounded-full flex items-center justify-center shrink-0 ${
                          r.type === "earn" ? "bg-green-500/10" :
                          r.type === "redeem" ? "bg-orange-500/10" : "bg-blue-500/10"
                        }`}>
                          {r.type === "earn" ? <ArrowUpRight className="h-4 w-4 text-green-500" /> :
                           r.type === "redeem" ? <Gift className="h-4 w-4 text-orange-500" /> :
                           <Settings className="h-4 w-4 text-blue-500" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium truncate">{profile?.username || r.user_id.slice(0, 8)}</p>
                            <Badge variant="secondary" className="text-[10px] h-4 shrink-0">
                              {r.type === "earn" ? "Tích điểm" : r.type === "redeem" ? "Đổi thưởng" : "Admin"}
                            </Badge>
                          </div>
                          <p className="text-[10px] text-muted-foreground truncate">{r.description}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={`text-sm font-bold ${r.points > 0 ? "text-green-600" : "text-orange-600"}`}>
                            {r.points > 0 ? "+" : ""}{r.points}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            {new Date(r.created_at).toLocaleDateString("vi-VN")}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Adjust Dialog */}
      <Dialog open={adjustDialog} onOpenChange={setAdjustDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Điều chỉnh điểm thưởng</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-xs">Người dùng</Label>
              <Select value={adjustUserId} onValueChange={setAdjustUserId}>
                <SelectTrigger><SelectValue placeholder="Chọn người dùng" /></SelectTrigger>
                <SelectContent>
                  {profiles.map((p: any) => (
                    <SelectItem key={p.user_id} value={p.user_id}>
                      {p.username || p.user_id.slice(0, 8)} ({p.total_points || 0} điểm)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Hành động</Label>
                <Select value={adjustType} onValueChange={(v) => setAdjustType(v as "add" | "deduct")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="add">➕ Cộng điểm</SelectItem>
                    <SelectItem value="deduct">➖ Trừ điểm</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Số điểm</Label>
                <Input type="number" value={adjustAmount} onChange={(e) => setAdjustAmount(e.target.value)} placeholder="100" min="1" />
              </div>
            </div>
            <div>
              <Label className="text-xs">Lý do (tùy chọn)</Label>
              <Input value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="VD: Bù điểm, khuyến mãi..." />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAdjustDialog(false)}>Hủy</Button>
            <Button onClick={handleAdjust} disabled={adjusting || !adjustUserId || !adjustAmount} className="gap-2">
              {adjusting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Xác nhận
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Clear Confirm */}
      <AlertDialog open={clearConfirm} onOpenChange={setClearConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Dọn dẹp bản ghi cũ?</AlertDialogTitle>
            <AlertDialogDescription>
              Xóa tất cả bản ghi điểm thưởng cũ hơn 90 ngày. Thao tác không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={handleClearOld}>Xóa bản ghi cũ</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}

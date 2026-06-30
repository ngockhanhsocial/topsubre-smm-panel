import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Star, Gift, TrendingUp, ArrowDownRight, ArrowUpRight, Coins, Clock,
  ShoppingCart, Trophy, Loader2, AlertTriangle
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const formatVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

export default function LoyaltyPoints() {
  const { user, profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [redeemAmount, setRedeemAmount] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [confirmRedeem, setConfirmRedeem] = useState(false);

  const totalPoints = (profile as any)?.total_points || 0;

  // Fetch loyalty settings
  const { data: settings } = useQuery({
    queryKey: ["loyalty-settings"],
    queryFn: async () => {
      const keys = ["loyalty_points_rate", "loyalty_redeem_rate", "loyalty_min_redeem", "loyalty_enabled"];
      const { data } = await supabase.from("site_settings").select("key, value").in("key", keys);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return {
        pointsRate: parseFloat(map.loyalty_points_rate || "1"),
        redeemRate: parseFloat(map.loyalty_redeem_rate || "10"),
        minRedeem: parseInt(map.loyalty_min_redeem || "100"),
        enabled: map.loyalty_enabled !== "false",
      };
    },
    staleTime: 60000,
  });

  // Fetch point history
  const { data: history = [], isLoading } = useQuery({
    queryKey: ["loyalty-history", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("loyalty_points")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!user?.id,
  });

  const redeemPoints = parseInt(redeemAmount) || 0;
  const redeemValue = redeemPoints * (settings?.redeemRate || 10);

  const handleRedeem = async () => {
    if (!user || !settings) return;
    if (redeemPoints < (settings.minRedeem || 100)) {
      toast({ title: `Tối thiểu ${settings.minRedeem} điểm`, variant: "destructive" });
      return;
    }
    if (redeemPoints > totalPoints) {
      toast({ title: "Không đủ điểm", variant: "destructive" });
      return;
    }

    setRedeeming(true);
    try {
      // Deduct points
      const { error: pointsErr } = await supabase.from("loyalty_points").insert({
        user_id: user.id,
        points: -redeemPoints,
        type: "redeem",
        description: `Đổi ${redeemPoints} điểm → ${formatVND(redeemValue)}`,
      });
      if (pointsErr) throw pointsErr;

      // Update profile points and balance
      const newPoints = totalPoints - redeemPoints;
      const newBalance = (profile?.balance || 0) + redeemValue;
      const { error: profileErr } = await supabase
        .from("profiles")
        .update({ total_points: newPoints, balance: newBalance })
        .eq("user_id", user.id);
      if (profileErr) throw profileErr;

      // Log transaction
      await supabase.from("transactions").insert({
        user_id: user.id,
        type: "deposit",
        amount: redeemValue,
        balance_before: profile?.balance || 0,
        balance_after: newBalance,
        status: "completed",
        description: `Đổi ${redeemPoints} điểm thưởng`,
        payment_method: "loyalty_points",
      });

      toast({ title: "Đổi điểm thành công!", description: `+${formatVND(redeemValue)} vào số dư` });
      setRedeemAmount("");
      setConfirmRedeem(false);
      queryClient.invalidateQueries({ queryKey: ["loyalty-history"] });
      refreshProfile();
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    }
    setRedeeming(false);
  };

  const earnedTotal = history.filter(h => h.type === "earn").reduce((a, b) => a + b.points, 0);
  const redeemedTotal = Math.abs(history.filter(h => h.type === "redeem").reduce((a, b) => a + b.points, 0));

  if (!settings?.enabled) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <Star className="h-12 w-12 text-muted-foreground/30 mb-4" />
          <p className="text-muted-foreground">Chương trình điểm thưởng hiện chưa được kích hoạt.</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-4 max-w-3xl mx-auto">
        <h1 className="text-xl font-bold flex items-center gap-2 px-1">
          <Star className="h-5 w-5 text-primary" /> Điểm thưởng
        </h1>

        {/* Points Overview */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <Card className="overflow-hidden">
            <div className="bg-gradient-to-br from-primary/80 to-primary p-5 text-primary-foreground">
              <div className="flex items-center gap-2 mb-1">
                <Coins className="h-5 w-5" />
                <span className="text-sm font-medium opacity-90">Tổng điểm</span>
              </div>
              <p className="text-3xl font-bold">{totalPoints.toLocaleString("vi-VN")}</p>
              <p className="text-xs opacity-75 mt-1">≈ {formatVND(totalPoints * (settings?.redeemRate || 10))}</p>
            </div>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <ArrowUpRight className="h-4 w-4 text-green-500" />
                <span className="text-xs text-muted-foreground">Đã tích lũy</span>
              </div>
              <p className="text-xl font-bold text-green-600">{earnedTotal.toLocaleString("vi-VN")}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-1">
                <ArrowDownRight className="h-4 w-4 text-orange-500" />
                <span className="text-xs text-muted-foreground">Đã đổi thưởng</span>
              </div>
              <p className="text-xl font-bold text-orange-600">{redeemedTotal.toLocaleString("vi-VN")}</p>
            </CardContent>
          </Card>
        </div>

        {/* How it works */}
        <Card>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Trophy className="h-5 w-5 text-primary" />
              </div>
              <div className="text-sm space-y-1">
                <p className="font-semibold">Cách tích điểm</p>
                <p className="text-muted-foreground text-xs">
                  Mỗi đơn hàng hoàn thành, bạn nhận <span className="font-semibold text-primary">{settings?.pointsRate || 1} điểm / 1.000₫</span> chi tiêu.
                  Đổi <span className="font-semibold text-primary">{settings?.redeemRate || 10}₫ / 1 điểm</span> vào số dư.
                  Tối thiểu <span className="font-semibold text-primary">{settings?.minRedeem || 100} điểm</span> để đổi.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Redeem */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Gift className="h-4 w-4 text-primary" /> Đổi điểm thưởng
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <Input
                  type="number"
                  placeholder={`Tối thiểu ${settings?.minRedeem || 100} điểm`}
                  value={redeemAmount}
                  onChange={(e) => setRedeemAmount(e.target.value)}
                  min={settings?.minRedeem || 100}
                  max={totalPoints}
                />
              </div>
              <Button
                onClick={() => setConfirmRedeem(true)}
                disabled={redeemPoints < (settings?.minRedeem || 100) || redeemPoints > totalPoints}
                className="gap-2 shrink-0"
              >
                <Gift className="h-4 w-4" /> Đổi thưởng
              </Button>
            </div>
            {redeemPoints > 0 && (
              <div className="p-3 rounded-lg bg-muted/50 border text-sm">
                <span className="text-muted-foreground">Bạn sẽ nhận: </span>
                <span className="font-bold text-primary">{formatVND(redeemValue)}</span>
                <span className="text-muted-foreground"> vào số dư tài khoản</span>
              </div>
            )}
            <div className="flex gap-2">
              {[100, 500, 1000].filter(v => v <= totalPoints).map(v => (
                <Button key={v} variant="outline" size="sm" className="text-xs" onClick={() => setRedeemAmount(String(v))}>
                  {v} điểm
                </Button>
              ))}
              {totalPoints >= (settings?.minRedeem || 100) && (
                <Button variant="outline" size="sm" className="text-xs" onClick={() => setRedeemAmount(String(totalPoints))}>
                  Tất cả ({totalPoints})
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* History */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" /> Lịch sử điểm thưởng
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
            ) : history.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Chưa có lịch sử điểm thưởng</p>
            ) : (
              <ScrollArea className="max-h-[400px]">
                <div className="space-y-2">
                  {history.map((h: any) => (
                    <div key={h.id} className="flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted/30 transition-colors">
                      <div className={`h-9 w-9 rounded-full flex items-center justify-center shrink-0 ${
                        h.type === "earn" ? "bg-green-500/10" : "bg-orange-500/10"
                      }`}>
                        {h.type === "earn" ? (
                          <TrendingUp className="h-4 w-4 text-green-500" />
                        ) : (
                          <Gift className="h-4 w-4 text-orange-500" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{h.description}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {new Date(h.created_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                        </p>
                      </div>
                      <Badge
                        variant="outline"
                        className={h.type === "earn"
                          ? "bg-green-500/10 text-green-600 border-green-500/30"
                          : "bg-orange-500/10 text-orange-600 border-orange-500/30"
                        }
                      >
                        {h.points > 0 ? "+" : ""}{h.points}
                      </Badge>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        {/* Confirm Redeem Dialog */}
        <AlertDialog open={confirmRedeem} onOpenChange={setConfirmRedeem}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Xác nhận đổi điểm thưởng</AlertDialogTitle>
              <AlertDialogDescription>
                Bạn sẽ đổi <span className="font-semibold">{redeemPoints.toLocaleString("vi-VN")} điểm</span> thành{" "}
                <span className="font-semibold text-primary">{formatVND(redeemValue)}</span> vào số dư tài khoản.
                Hành động này không thể hoàn tác.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Hủy</AlertDialogCancel>
              <AlertDialogAction onClick={handleRedeem} disabled={redeeming}>
                {redeeming ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Gift className="h-4 w-4 mr-2" />}
                Xác nhận đổi
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </DashboardLayout>
  );
}

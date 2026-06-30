import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Users, Copy, DollarSign, TrendingUp, Link2, Gift, Landmark, Plus, Edit, Trash2, ArrowDownToLine, BarChart3 } from "lucide-react";
import SweetAlert from "@/components/SweetAlert";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid } from "recharts";

const formatPrice = (p: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(p);
const formatDate = (d: string) => new Date(d).toLocaleString("vi-VN");

const PUBLISHED_URL = "https://hotrotuongtacsmm.lovable.app";

export default function Referral() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [bankDialog, setBankDialog] = useState(false);
  const [editBank, setEditBank] = useState<any>(null);
  const [bankForm, setBankForm] = useState({ bank_name: "", account_number: "", account_holder: "" });
  const [withdrawDialog, setWithdrawDialog] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [alert, setAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });

  // Fetch or create referral code
  const { data: referralCode, isLoading } = useQuery({
    queryKey: ["referral-code", user?.id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("referral_codes")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (data) return data;
      const code = `REF${user!.id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
      const { data: newCode } = await (supabase as any)
        .from("referral_codes")
        .insert({ user_id: user!.id, code })
        .select()
        .single();
      return newCode;
    },
    enabled: !!user,
  });

  const { data: earnings = [] } = useQuery({
    queryKey: ["referral-earnings", user?.id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("referral_earnings")
        .select("*")
        .eq("referrer_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: bankAccounts = [] } = useQuery({
    queryKey: ["referral-banks", user?.id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("referral_bank_accounts")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  const { data: withdrawals = [] } = useQuery({
    queryKey: ["referral-withdrawals", user?.id],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("referral_withdrawals")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!user,
  });

  // Use published URL for referral link
  const referralLink = referralCode ? `${PUBLISHED_URL}/auth?ref=${referralCode.code}` : "";

  const copyText = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "📋 Đã copy!" });
  };

  const totalEarned = referralCode?.total_earned || 0;
  const totalReferrals = referralCode?.total_referrals || 0;
  const commissionPercent = referralCode?.commission_percent || 5;
  const pendingEarnings = earnings.filter((e: any) => e.status === "pending").reduce((s: number, e: any) => s + (e.amount || 0), 0);
  const withdrawnTotal = withdrawals.filter((w: any) => w.status === "completed").reduce((s: number, w: any) => s + (w.amount || 0), 0);
  const availableBalance = totalEarned - withdrawnTotal - withdrawals.filter((w: any) => w.status === "pending").reduce((s: number, w: any) => s + (w.amount || 0), 0);

  // Earnings chart data
  const earningsChartData = useMemo(() => {
    const days: Record<string, { date: string; amount: number }> = {};
    const now = new Date();
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      days[key] = { date: key, amount: 0 };
    }
    earnings.forEach((e: any) => {
      const key = e.created_at?.slice(0, 10);
      if (days[key]) days[key].amount += Number(e.amount);
    });
    return Object.values(days);
  }, [earnings]);
  const earningsChartConfig = { amount: { label: "Hoa hồng", color: "hsl(var(--primary))" } };

  // Bank account CRUD
  const openBankDialog = (b?: any) => {
    setEditBank(b || null);
    setBankForm({
      bank_name: b?.bank_name || "",
      account_number: b?.account_number || "",
      account_holder: b?.account_holder || "",
    });
    setBankDialog(true);
  };

  const saveBank = async () => {
    if (!bankForm.bank_name || !bankForm.account_number || !bankForm.account_holder) {
      toast({ title: "Vui lòng điền đầy đủ thông tin", variant: "destructive" });
      return;
    }
    const payload = { ...bankForm, user_id: user!.id };
    const { error } = editBank
      ? await (supabase as any).from("referral_bank_accounts").update(bankForm).eq("id", editBank.id)
      : await (supabase as any).from("referral_bank_accounts").insert(payload);
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
      return;
    }
    setAlert({ open: true, type: "success", title: editBank ? "Đã cập nhật" : "Đã thêm tài khoản", description: "Thông tin ngân hàng đã được lưu" });
    setBankDialog(false);
    queryClient.invalidateQueries({ queryKey: ["referral-banks", user?.id] });
  };

  const deleteBank = async (id: string) => {
    await (supabase as any).from("referral_bank_accounts").delete().eq("id", id);
    toast({ title: "Đã xóa tài khoản ngân hàng" });
    queryClient.invalidateQueries({ queryKey: ["referral-banks", user?.id] });
  };

  // Withdraw request
  const handleWithdraw = async () => {
    const amount = parseFloat(withdrawAmount);
    if (!amount || amount <= 0) {
      toast({ title: "Số tiền không hợp lệ", variant: "destructive" });
      return;
    }
    if (amount > availableBalance) {
      toast({ title: "Số dư không đủ", description: `Số dư khả dụng: ${formatPrice(availableBalance)}`, variant: "destructive" });
      return;
    }
    const defaultBank = bankAccounts[0];
    if (!defaultBank) {
      toast({ title: "Vui lòng thêm tài khoản ngân hàng trước", variant: "destructive" });
      return;
    }
    const { error } = await (supabase as any).from("referral_withdrawals").insert({
      user_id: user!.id,
      amount,
      bank_name: defaultBank.bank_name,
      account_number: defaultBank.account_number,
      account_holder: defaultBank.account_holder,
    });
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
      return;
    }
    setAlert({ open: true, type: "success", title: "Đã gửi yêu cầu rút tiền", description: `${formatPrice(amount)} sẽ được chuyển sau khi admin duyệt` });
    setWithdrawDialog(false);
    setWithdrawAmount("");
    queryClient.invalidateQueries({ queryKey: ["referral-withdrawals", user?.id] });
  };

  return (
    <DashboardLayout>
      <SweetAlert open={alert.open} type={alert.type} title={alert.title} description={alert.description} onClose={() => setAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-6 max-w-4xl">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl gradient-primary flex items-center justify-center shadow-lg shadow-primary/25">
            <Users className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Giới thiệu bạn bè</h1>
            <p className="text-sm text-muted-foreground">Nhận hoa hồng {commissionPercent}% từ mỗi đơn hàng của người bạn giới thiệu</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card><CardContent className="p-4 text-center">
            <Users className="h-6 w-6 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{totalReferrals}</p>
            <p className="text-xs text-muted-foreground">Người giới thiệu</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <DollarSign className="h-6 w-6 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{formatPrice(totalEarned)}</p>
            <p className="text-xs text-muted-foreground">Tổng hoa hồng</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <TrendingUp className="h-6 w-6 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{formatPrice(availableBalance > 0 ? availableBalance : 0)}</p>
            <p className="text-xs text-muted-foreground">Khả dụng rút</p>
          </CardContent></Card>
          <Card><CardContent className="p-4 text-center">
            <Gift className="h-6 w-6 text-primary mx-auto mb-1" />
            <p className="text-2xl font-bold">{commissionPercent}%</p>
            <p className="text-xs text-muted-foreground">Hoa hồng</p>
          </CardContent></Card>
        </div>

        {/* Earnings Chart */}
        {earnings.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-primary" /> Thu nhập 30 ngày gần đây
              </CardTitle>
            </CardHeader>
            <CardContent className="px-2 pb-4">
              <ChartContainer config={earningsChartConfig} className="h-[180px] w-full">
                <AreaChart data={earningsChartData} margin={{ top: 5, right: 10, bottom: 5, left: 5 }}>
                  <defs>
                    <linearGradient id="earningsGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted/50" />
                  <XAxis dataKey="date" tickFormatter={(v) => { const d = new Date(v); return `${d.getDate()}/${d.getMonth()+1}`; }} tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={(v) => v >= 1000 ? `${(v/1000).toFixed(0)}K` : v} width={35} />
                  <ChartTooltip content={<ChartTooltipContent formatter={(value) => formatPrice(Number(value))} />} />
                  <Area type="monotone" dataKey="amount" stroke="hsl(var(--primary))" fill="url(#earningsGradient)" strokeWidth={2} />
                </AreaChart>
              </ChartContainer>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="link">
          <TabsList className="w-full grid grid-cols-4">
            <TabsTrigger value="link">Link giới thiệu</TabsTrigger>
            <TabsTrigger value="bank">Ngân hàng</TabsTrigger>
            <TabsTrigger value="withdraw">Rút tiền</TabsTrigger>
            <TabsTrigger value="history">Lịch sử</TabsTrigger>
          </TabsList>

          {/* Link Tab */}
          <TabsContent value="link" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><Link2 className="h-5 w-5 text-primary" /> Link giới thiệu</CardTitle>
                <CardDescription>Chia sẻ link này để nhận hoa hồng khi bạn bè đặt đơn</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">Mã giới thiệu (tự động tạo)</label>
                  <div className="flex gap-0">
                    <Input value={referralCode?.code || ""} readOnly className="rounded-r-none border-r-0 font-mono bg-muted/50" />
                    <Button className="rounded-l-none" onClick={() => copyText(referralCode?.code || "")}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-xs font-semibold text-muted-foreground">Link giới thiệu (theo domain chính thức)</label>
                  <div className="flex gap-0">
                    <Input value={referralLink} readOnly className="rounded-r-none border-r-0 font-mono text-xs bg-muted/50" />
                    <Button className="rounded-l-none" onClick={() => copyText(referralLink)}>
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-[10px] text-muted-foreground">Link tự động theo URL publish: {PUBLISHED_URL}</p>
                </div>
              </CardContent>
            </Card>

            {/* How it works */}
            <Card>
              <CardHeader><CardTitle className="text-lg">Cách hoạt động</CardTitle></CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-3 gap-4">
                  {[
                    { step: "1", title: "Chia sẻ link", desc: "Gửi link giới thiệu cho bạn bè" },
                    { step: "2", title: "Bạn bè đăng ký", desc: "Họ đăng ký và sử dụng dịch vụ" },
                    { step: "3", title: "Nhận hoa hồng", desc: `Bạn nhận ${commissionPercent}% từ mỗi đơn hàng` },
                  ].map((s) => (
                    <div key={s.step} className="text-center p-4 rounded-lg bg-muted/50">
                      <div className="h-10 w-10 rounded-full bg-primary text-primary-foreground font-bold text-lg flex items-center justify-center mx-auto mb-2">{s.step}</div>
                      <p className="font-semibold text-sm">{s.title}</p>
                      <p className="text-xs text-muted-foreground mt-1">{s.desc}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Bank Tab */}
          <TabsContent value="bank" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2"><Landmark className="h-5 w-5 text-primary" /> Tài khoản ngân hàng</CardTitle>
                    <CardDescription>Thêm tài khoản để nhận hoa hồng khi rút tiền</CardDescription>
                  </div>
                  <Button size="sm" onClick={() => openBankDialog()}><Plus className="h-4 w-4 mr-1" /> Thêm</Button>
                </div>
              </CardHeader>
              <CardContent>
                {bankAccounts.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">
                    <Landmark className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    <p>Chưa có tài khoản ngân hàng</p>
                    <p className="text-xs mt-1">Thêm tài khoản để có thể rút hoa hồng</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {bankAccounts.map((b: any) => (
                      <div key={b.id} className="p-4 rounded-lg border border-border/50 bg-muted/30">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-semibold text-sm">{b.bank_name}</p>
                            <p className="font-mono text-sm mt-1">{b.account_number}</p>
                            <p className="text-xs text-muted-foreground">{b.account_holder}</p>
                          </div>
                          <div className="flex gap-1">
                            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openBankDialog(b)}><Edit className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => deleteBank(b.id)}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Withdraw Tab */}
          <TabsContent value="withdraw" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg flex items-center gap-2"><ArrowDownToLine className="h-5 w-5 text-primary" /> Rút hoa hồng</CardTitle>
                    <CardDescription>Số dư khả dụng: <span className="font-bold text-primary">{formatPrice(availableBalance > 0 ? availableBalance : 0)}</span></CardDescription>
                  </div>
                  <Button onClick={() => setWithdrawDialog(true)} disabled={availableBalance <= 0 || bankAccounts.length === 0}>
                    <ArrowDownToLine className="h-4 w-4 mr-1" /> Rút tiền
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {bankAccounts.length === 0 && (
                  <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30 text-sm text-yellow-700 dark:text-yellow-400 mb-4">
                    ⚠️ Bạn cần thêm tài khoản ngân hàng trước khi rút tiền
                  </div>
                )}
                {withdrawals.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">
                    <ArrowDownToLine className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    <p>Chưa có yêu cầu rút tiền nào</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {withdrawals.map((w: any) => (
                      <div key={w.id} className="p-3 rounded-lg border border-border/50">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-primary">{formatPrice(w.amount)}</span>
                          <Badge variant={w.status === "completed" ? "default" : w.status === "pending" ? "secondary" : "destructive"}>
                            {w.status === "completed" ? "Đã chuyển" : w.status === "pending" ? "Chờ duyệt" : "Từ chối"}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{w.bank_name} — {w.account_number}</p>
                        <p className="text-xs text-muted-foreground">{formatDate(w.created_at)}</p>
                        {w.admin_note && <p className="text-xs mt-1 text-muted-foreground italic">Ghi chú: {w.admin_note}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-lg">Lịch sử hoa hồng</CardTitle></CardHeader>
              <CardContent className="p-0">
                {earnings.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">Chưa có lịch sử hoa hồng</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b">
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">Ngày</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">Hoa hồng</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">%</th>
                        <th className="text-left py-3 px-4 font-medium text-muted-foreground">Trạng thái</th>
                      </tr></thead>
                      <tbody>
                        {earnings.map((e: any) => (
                          <tr key={e.id} className="border-b border-border/50 last:border-0">
                            <td className="py-3 px-4 text-xs">{formatDate(e.created_at)}</td>
                            <td className="py-3 px-4 font-medium text-primary">{formatPrice(e.amount)}</td>
                            <td className="py-3 px-4">{e.commission_percent}%</td>
                            <td className="py-3 px-4">
                              <Badge variant={e.status === "completed" ? "outline" : "secondary"}>
                                {e.status === "completed" ? "Đã thanh toán" : "Chờ xử lý"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Bank Dialog */}
      <Dialog open={bankDialog} onOpenChange={setBankDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editBank ? "Sửa tài khoản ngân hàng" : "Thêm tài khoản ngân hàng"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tên ngân hàng</Label>
              <Input value={bankForm.bank_name} onChange={e => setBankForm({ ...bankForm, bank_name: e.target.value })} placeholder="VD: Vietcombank, MB Bank, TP Bank..." />
            </div>
            <div className="space-y-2">
              <Label>Số tài khoản</Label>
              <Input value={bankForm.account_number} onChange={e => setBankForm({ ...bankForm, account_number: e.target.value })} placeholder="Nhập số tài khoản" />
            </div>
            <div className="space-y-2">
              <Label>Chủ tài khoản</Label>
              <Input value={bankForm.account_holder} onChange={e => setBankForm({ ...bankForm, account_holder: e.target.value.toUpperCase() })} placeholder="NGUYEN VAN A" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBankDialog(false)}>Hủy</Button>
            <Button onClick={saveBank} disabled={!bankForm.bank_name || !bankForm.account_number || !bankForm.account_holder}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Withdraw Dialog */}
      <Dialog open={withdrawDialog} onOpenChange={setWithdrawDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Yêu cầu rút hoa hồng</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-muted/50 text-sm">
              <p>Số dư khả dụng: <span className="font-bold text-primary">{formatPrice(availableBalance > 0 ? availableBalance : 0)}</span></p>
              {bankAccounts[0] && (
                <p className="text-xs text-muted-foreground mt-1">
                  Chuyển đến: {bankAccounts[0].bank_name} — {bankAccounts[0].account_number} — {bankAccounts[0].account_holder}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Số tiền muốn rút (VND)</Label>
              <Input type="number" value={withdrawAmount} onChange={e => setWithdrawAmount(e.target.value)} placeholder="100000" min="10000" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWithdrawDialog(false)}>Hủy</Button>
            <Button onClick={handleWithdraw} disabled={!withdrawAmount || parseFloat(withdrawAmount) <= 0}>Gửi yêu cầu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  );
}

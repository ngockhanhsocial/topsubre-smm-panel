import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import SweetAlert from "@/components/SweetAlert";
import {
  Search, ArrowUpRight, ArrowDownRight, Wallet, TrendingUp,
  CreditCard, RefreshCw, CheckCircle, XCircle, DollarSign
} from "lucide-react";

const formatVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);
const formatDate = (d: string) =>
  new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const typeConfig: Record<string, { label: string; icon: typeof ArrowUpRight; color: string }> = {
  deposit: { label: "Nạp tiền", icon: ArrowUpRight, color: "text-green-500" },
  order: { label: "Đặt đơn", icon: ArrowDownRight, color: "text-destructive" },
  refund: { label: "Hoàn tiền", icon: ArrowUpRight, color: "text-primary" },
};

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" }> = {
  pending: { label: "Chờ duyệt", variant: "secondary" },
  completed: { label: "Thành công", variant: "default" },
  rejected: { label: "Từ chối", variant: "destructive" },
};

export default function AdminTransactions() {
  const { toast } = useToast();
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });
  const showAlert = (type: "success" | "error" | "warning", title: string, description: string) => setSweetAlert({ open: true, type, title, description });
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [manualDialog, setManualDialog] = useState(false);
  const [manualForm, setManualForm] = useState({ username: "", amount: "", description: "" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { fetchTransactions(); }, []);

  const fetchTransactions = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("transactions")
      .select("*, profiles!inner(username, full_name)")
      .order("created_at", { ascending: false })
      .limit(500);
    setTransactions(data || []);
    setLoading(false);
  };

  const updateStatus = async (id: string, status: string) => {
    const { error } = await supabase.from("transactions").update({ status }).eq("id", id);
    if (error) {
      showAlert("error", "Lỗi", error.message);
      return;
    }
    showAlert("success", "Cập nhật thành công", `Trạng thái: ${statusConfig[status]?.label || status}`);
    fetchTransactions();
  };

  const handleManualDeposit = async () => {
    if (!manualForm.username || !manualForm.amount) return;
    setSubmitting(true);
    try {
      const { data: profile, error: pErr } = await supabase
        .from("profiles")
        .select("user_id, balance")
        .ilike("username", manualForm.username)
        .single();
      if (pErr || !profile) {
        showAlert("error", "Lỗi", "Không tìm thấy user");
        setSubmitting(false);
        return;
      }
      const amount = parseFloat(manualForm.amount);
      const newBalance = Number(profile.balance) + amount;
      const { error: tErr } = await supabase.from("transactions").insert({
        user_id: profile.user_id,
        type: "deposit",
        amount,
        balance_before: profile.balance,
        balance_after: newBalance,
        status: "completed",
        description: manualForm.description || "Admin nạp tiền thủ công",
        payment_method: "manual",
      });
      if (tErr) throw tErr;
      await supabase.from("profiles").update({ balance: newBalance }).eq("user_id", profile.user_id);
      showAlert("success", "Nạp tiền thành công!", `${formatVND(amount)} cho ${manualForm.username}`);
      setManualDialog(false);
      setManualForm({ username: "", amount: "", description: "" });
      fetchTransactions();
    } catch (e: any) {
      showAlert("error", "Lỗi", e.message);
    }
    setSubmitting(false);
  };

  // Stats
  const totalDeposit = transactions.filter(t => t.type === "deposit" && t.status === "completed").reduce((s, t) => s + Number(t.amount), 0);
  const totalOrder = transactions.filter(t => t.type === "order" && t.status === "completed").reduce((s, t) => s + Number(t.amount), 0);
  const pendingCount = transactions.filter(t => t.status === "pending").length;

  const filtered = transactions.filter(tx => {
    if (typeFilter !== "all" && tx.type !== typeFilter) return false;
    if (statusFilter !== "all" && tx.status !== statusFilter) return false;
    if (search) {
      const s = search.toLowerCase();
      const username = (tx.profiles as any)?.username || "";
      return username.toLowerCase().includes(s) || tx.id.includes(s) || (tx.transaction_ref || "").includes(s);
    }
    return true;
  });

  return (
    <AdminLayout>
      <SweetAlert open={sweetAlert.open} type={sweetAlert.type} title={sweetAlert.title} description={sweetAlert.description} onClose={() => setSweetAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-bold">Quản lý giao dịch</h1>
          <Button onClick={() => setManualDialog(true)}>
            <DollarSign className="h-4 w-4 mr-2" />Nạp tiền thủ công
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card><CardContent className="p-3 sm:p-4 flex items-center gap-2">
            <div className="p-2 rounded-xl bg-primary/10"><Wallet className="h-4 w-4 text-primary" /></div>
            <div><p className="text-lg font-bold">{transactions.length}</p><p className="text-[10px] text-muted-foreground">Tổng GD</p></div>
          </CardContent></Card>
          <Card><CardContent className="p-3 sm:p-4 flex items-center gap-2">
            <div className="p-2 rounded-xl bg-green-500/10"><ArrowUpRight className="h-4 w-4 text-green-500" /></div>
            <div><p className="text-sm font-bold truncate">{formatVND(totalDeposit)}</p><p className="text-[10px] text-muted-foreground">Tổng nạp</p></div>
          </CardContent></Card>
          <Card><CardContent className="p-3 sm:p-4 flex items-center gap-2">
            <div className="p-2 rounded-xl bg-destructive/10"><ArrowDownRight className="h-4 w-4 text-destructive" /></div>
            <div><p className="text-sm font-bold truncate">{formatVND(totalOrder)}</p><p className="text-[10px] text-muted-foreground">Tổng chi</p></div>
          </CardContent></Card>
          <Card><CardContent className="p-3 sm:p-4 flex items-center gap-2">
            <div className="p-2 rounded-xl bg-yellow-500/10"><RefreshCw className="h-4 w-4 text-yellow-500" /></div>
            <div><p className="text-lg font-bold">{pendingCount}</p><p className="text-[10px] text-muted-foreground">Chờ duyệt</p></div>
          </CardContent></Card>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Tìm username, mã GD..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-9" />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-full sm:w-32 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả loại</SelectItem>
              <SelectItem value="deposit">Nạp tiền</SelectItem>
              <SelectItem value="order">Đặt đơn</SelectItem>
              <SelectItem value="refund">Hoàn tiền</SelectItem>
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-full sm:w-32 h-9"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả TT</SelectItem>
              <SelectItem value="pending">Chờ duyệt</SelectItem>
              <SelectItem value="completed">Thành công</SelectItem>
              <SelectItem value="rejected">Từ chối</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            {/* Mobile cards */}
            <div className="space-y-2 p-3 md:hidden">
              {loading ? Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20" />) :
                filtered.length === 0 ? <p className="text-center text-muted-foreground py-6">Không có giao dịch</p> :
                filtered.slice(0, 50).map(tx => {
                  const tc = typeConfig[tx.type] || { label: tx.type, icon: Wallet, color: "" };
                  const sc = statusConfig[tx.status] || { label: tx.status, variant: "secondary" as const };
                  return (
                    <div key={tx.id} className="p-3 rounded-lg border border-border/50">
                      <div className="flex items-center justify-between mb-1">
                        <Badge variant="outline" className="text-[10px] gap-1">
                          <tc.icon className={`h-3 w-3 ${tc.color}`} />{tc.label}
                        </Badge>
                        <Badge variant={sc.variant} className="text-[10px]">{sc.label}</Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-muted-foreground">{(tx.profiles as any)?.username || "—"}</span>
                        <span className={`text-sm font-bold ${tx.type === "order" ? "text-destructive" : "text-green-600"}`}>
                          {tx.type === "order" ? "-" : "+"}{formatVND(tx.amount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[10px] text-muted-foreground">{formatDate(tx.created_at)}</span>
                        {tx.status === "pending" && (
                          <div className="flex gap-1">
                            <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px]" onClick={() => updateStatus(tx.id, "completed")}>
                              <CheckCircle className="h-3 w-3 mr-1" />Duyệt
                            </Button>
                            <Button size="sm" variant="ghost" className="h-6 px-2 text-[10px] text-destructive" onClick={() => updateStatus(tx.id, "rejected")}>
                              <XCircle className="h-3 w-3 mr-1" />Từ chối
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Loại</TableHead>
                    <TableHead>Số tiền</TableHead>
                    <TableHead>Trước</TableHead>
                    <TableHead>Sau</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Mô tả</TableHead>
                    <TableHead>Mã GD</TableHead>
                    <TableHead>Thời gian</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>{Array.from({ length: 10 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>
                  )) : filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">Không có giao dịch</TableCell></TableRow>
                  ) : filtered.slice(0, 100).map(tx => {
                    const tc = typeConfig[tx.type] || { label: tx.type, icon: Wallet, color: "" };
                    const sc = statusConfig[tx.status] || { label: tx.status, variant: "secondary" as const };
                    return (
                      <TableRow key={tx.id}>
                        <TableCell className="font-medium text-xs">{(tx.profiles as any)?.username || "—"}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-[10px] gap-1 whitespace-nowrap">
                            <tc.icon className={`h-3 w-3 ${tc.color}`} />{tc.label}
                          </Badge>
                        </TableCell>
                        <TableCell className={`font-semibold whitespace-nowrap ${tx.type === "order" ? "text-destructive" : "text-green-600"}`}>
                          {tx.type === "order" ? "-" : "+"}{formatVND(tx.amount)}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatVND(tx.balance_before)}</TableCell>
                        <TableCell className="text-xs font-medium">{formatVND(tx.balance_after)}</TableCell>
                        <TableCell><Badge variant={sc.variant}>{sc.label}</Badge></TableCell>
                        <TableCell className="text-xs max-w-[150px] truncate">{tx.description || "—"}</TableCell>
                        <TableCell className="text-xs font-mono text-muted-foreground">{(tx.transaction_ref || "—").substring(0, 12)}</TableCell>
                        <TableCell className="text-xs whitespace-nowrap">{formatDate(tx.created_at)}</TableCell>
                        <TableCell>
                          {tx.status === "pending" && (
                            <div className="flex gap-1">
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => updateStatus(tx.id, "completed")} title="Duyệt">
                                <CheckCircle className="h-4 w-4 text-green-500" />
                              </Button>
                              <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => updateStatus(tx.id, "rejected")} title="Từ chối">
                                <XCircle className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Manual Deposit Dialog */}
      <Dialog open={manualDialog} onOpenChange={setManualDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Nạp tiền thủ công</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Username</Label>
              <Input value={manualForm.username} onChange={e => setManualForm({ ...manualForm, username: e.target.value })} placeholder="Nhập username..." />
            </div>
            <div className="space-y-2">
              <Label>Số tiền (VND)</Label>
              <Input type="number" value={manualForm.amount} onChange={e => setManualForm({ ...manualForm, amount: e.target.value })} placeholder="100000" />
            </div>
            <div className="space-y-2">
              <Label>Ghi chú</Label>
              <Input value={manualForm.description} onChange={e => setManualForm({ ...manualForm, description: e.target.value })} placeholder="Admin nạp tiền thủ công" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setManualDialog(false)}>Hủy</Button>
            <Button onClick={handleManualDeposit} disabled={submitting || !manualForm.username || !manualForm.amount}>
              {submitting ? "Đang xử lý..." : "Nạp tiền"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

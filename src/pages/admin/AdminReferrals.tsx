import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Users, DollarSign, TrendingUp, Search, Edit, CheckCircle, XCircle,
  RefreshCw, Plus, Trash2, Landmark, ArrowDownToLine, Settings
} from "lucide-react";
import SweetAlert from "@/components/SweetAlert";

const formatVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);
const formatDate = (d: string) => new Date(d).toLocaleString("vi-VN");

export default function AdminReferrals() {
  const { toast } = useToast();
  const [codes, setCodes] = useState<any[]>([]);
  const [earnings, setEarnings] = useState<any[]>([]);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [withdrawals, setWithdrawals] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Dialogs
  const [editDialog, setEditDialog] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [codeForm, setCodeForm] = useState({ code: "", commission_percent: "5", is_active: true, total_referrals: "0", total_earned: "0" });

  const [createDialog, setCreateDialog] = useState(false);
  const [createForm, setCreateForm] = useState({ user_id: "", code: "", commission_percent: "5" });

  const [withdrawNoteDialog, setWithdrawNoteDialog] = useState(false);
  const [selectedWithdrawal, setSelectedWithdrawal] = useState<any>(null);
  const [adminNote, setAdminNote] = useState("");

  const [alert, setAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [codesRes, earningsRes, banksRes, withdrawRes] = await Promise.all([
      (supabase as any).from("referral_codes").select("*").order("created_at", { ascending: false }),
      (supabase as any).from("referral_earnings").select("*").order("created_at", { ascending: false }).limit(200),
      (supabase as any).from("referral_bank_accounts").select("*").order("created_at", { ascending: false }),
      (supabase as any).from("referral_withdrawals").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    setCodes(codesRes.data || []);
    setEarnings(earningsRes.data || []);
    setBankAccounts(banksRes.data || []);
    setWithdrawals(withdrawRes.data || []);
    setLoading(false);
  };

  const stats = useMemo(() => ({
    totalCodes: codes.length,
    totalReferrals: codes.reduce((s, c) => s + (c.total_referrals || 0), 0),
    totalEarned: earnings.filter(e => e.status === "completed").reduce((s, e) => s + (e.amount || 0), 0),
    pendingEarnings: earnings.filter(e => e.status === "pending").reduce((s, e) => s + (e.amount || 0), 0),
    pendingWithdrawals: withdrawals.filter(w => w.status === "pending").reduce((s, w) => s + (w.amount || 0), 0),
    totalBankAccounts: bankAccounts.length,
  }), [codes, earnings, withdrawals, bankAccounts]);

  const filteredCodes = useMemo(() =>
    codes.filter(c => !search || c.code?.toLowerCase().includes(search.toLowerCase()) || c.user_id?.includes(search)),
  [codes, search]);

  // CRUD referral codes
  const openEdit = (item: any) => {
    setEditItem(item);
    setCodeForm({
      code: item.code || "",
      commission_percent: String(item.commission_percent || 5),
      is_active: item.is_active ?? true,
      total_referrals: String(item.total_referrals || 0),
      total_earned: String(item.total_earned || 0),
    });
    setEditDialog(true);
  };

  const saveCode = async () => {
    if (!editItem) return;
    const { error } = await (supabase as any).from("referral_codes").update({
      code: codeForm.code,
      commission_percent: parseFloat(codeForm.commission_percent) || 5,
      is_active: codeForm.is_active,
      total_referrals: parseInt(codeForm.total_referrals) || 0,
      total_earned: parseFloat(codeForm.total_earned) || 0,
    }).eq("id", editItem.id);
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
      return;
    }
    setAlert({ open: true, type: "success", title: "Đã cập nhật", description: `Mã ${codeForm.code} đã được lưu` });
    setEditDialog(false);
    fetchAll();
  };

  const openCreate = () => {
    setCreateForm({ user_id: "", code: "", commission_percent: "5" });
    setCreateDialog(true);
  };

  const createCode = async () => {
    if (!createForm.code) {
      toast({ title: "Vui lòng nhập mã", variant: "destructive" });
      return;
    }
    const payload: any = {
      code: createForm.code.toUpperCase(),
      commission_percent: parseFloat(createForm.commission_percent) || 5,
    };
    if (createForm.user_id) payload.user_id = createForm.user_id;
    const { error } = await (supabase as any).from("referral_codes").insert(payload);
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
      return;
    }
    setAlert({ open: true, type: "success", title: "Đã tạo mã giới thiệu", description: `Mã ${createForm.code.toUpperCase()} đã được tạo` });
    setCreateDialog(false);
    fetchAll();
  };

  const deleteCode = async (id: string) => {
    await (supabase as any).from("referral_codes").delete().eq("id", id);
    toast({ title: "Đã xóa mã giới thiệu" });
    fetchAll();
  };

  // Earnings management
  const updateEarningStatus = async (id: string, status: string) => {
    const { error } = await (supabase as any).from("referral_earnings").update({ status }).eq("id", id);
    if (error) { toast({ title: "Lỗi", description: error.message, variant: "destructive" }); return; }
    toast({ title: status === "completed" ? "✅ Đã duyệt" : "❌ Đã từ chối" });
    fetchAll();
  };

  // Withdrawal management
  const openWithdrawNote = (w: any) => {
    setSelectedWithdrawal(w);
    setAdminNote(w.admin_note || "");
    setWithdrawNoteDialog(true);
  };

  const updateWithdrawal = async (id: string, status: string) => {
    const payload: any = { status, processed_at: new Date().toISOString() };
    if (adminNote) payload.admin_note = adminNote;
    const { error } = await (supabase as any).from("referral_withdrawals").update(payload).eq("id", id);
    if (error) { toast({ title: "Lỗi", description: error.message, variant: "destructive" }); return; }
    setAlert({ open: true, type: "success", title: status === "completed" ? "Đã duyệt rút tiền" : "Đã từ chối", description: `Yêu cầu rút tiền đã được ${status === "completed" ? "duyệt" : "từ chối"}` });
    setWithdrawNoteDialog(false);
    fetchAll();
  };

  return (
    <AdminLayout>
      <SweetAlert open={alert.open} type={alert.type} title={alert.title} description={alert.description} onClose={() => setAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10"><Users className="h-5 w-5 text-primary" /></div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Quản lý Referral</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">Mã giới thiệu, hoa hồng, ngân hàng & yêu cầu rút tiền</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={openCreate}><Plus className="h-4 w-4 mr-1" /> Tạo mã</Button>
            <Button variant="outline" onClick={fetchAll} disabled={loading}>
              <RefreshCw className={`h-4 w-4 mr-1 ${loading ? "animate-spin" : ""}`} /> Làm mới
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: "Mã ref", value: stats.totalCodes, icon: Users, color: "text-primary" },
            { label: "Người GT", value: stats.totalReferrals, icon: TrendingUp, color: "text-primary" },
            { label: "HH đã trả", value: formatVND(stats.totalEarned), icon: DollarSign, color: "text-primary" },
            { label: "HH chờ duyệt", value: formatVND(stats.pendingEarnings), icon: DollarSign, color: "text-primary" },
            { label: "Rút chờ duyệt", value: formatVND(stats.pendingWithdrawals), icon: ArrowDownToLine, color: "text-primary" },
            { label: "TK ngân hàng", value: stats.totalBankAccounts, icon: Landmark, color: "text-primary" },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-3">
                <div className="flex items-center gap-1.5 mb-1">
                  <s.icon className={`h-3.5 w-3.5 ${s.color}`} />
                  <span className="text-[10px] text-muted-foreground">{s.label}</span>
                </div>
                <p className="text-sm font-bold truncate">{s.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <Tabs defaultValue="codes">
          <TabsList className="w-full grid grid-cols-4">
            <TabsTrigger value="codes">Mã GT ({codes.length})</TabsTrigger>
            <TabsTrigger value="earnings">Hoa hồng ({earnings.length})</TabsTrigger>
            <TabsTrigger value="banks">Ngân hàng ({bankAccounts.length})</TabsTrigger>
            <TabsTrigger value="withdrawals">
              Rút tiền {withdrawals.filter(w => w.status === "pending").length > 0 && (
                <Badge variant="destructive" className="ml-1 h-5 px-1.5 text-[10px]">{withdrawals.filter(w => w.status === "pending").length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Codes Tab */}
          <TabsContent value="codes" className="space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1 max-w-xs">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Tìm mã hoặc user ID..." className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
              </div>
            </div>
            <Card>
              <CardContent className="p-0">
                <div className="space-y-2 p-3 md:hidden">
                  {filteredCodes.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">Chưa có mã giới thiệu</p>
                  ) : filteredCodes.map(c => (
                    <div key={c.id} className="p-3 rounded-lg border border-border/50">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono font-bold text-sm text-primary">{c.code}</span>
                        <div className="flex items-center gap-1">
                          {c.is_active ? <Badge>Hoạt động</Badge> : <Badge variant="secondary">Tắt</Badge>}
                          <Badge variant="outline">{c.commission_percent}%</Badge>
                        </div>
                      </div>
                      <div className="text-xs text-muted-foreground space-y-0.5">
                        <p>User: {c.user_id?.slice(0, 12)}...</p>
                        <p>Giới thiệu: {c.total_referrals || 0} • Thu nhập: {formatVND(c.total_earned || 0)}</p>
                      </div>
                      <div className="flex gap-1 mt-2 justify-end">
                        <Button size="sm" variant="ghost" className="h-7" onClick={() => openEdit(c)}><Edit className="h-3 w-3" /></Button>
                        <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => deleteCode(c.id)}><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>Mã</TableHead>
                      <TableHead>User ID</TableHead>
                      <TableHead>HH %</TableHead>
                      <TableHead>Người GT</TableHead>
                      <TableHead>Tổng thu nhập</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead>Ngày tạo</TableHead>
                      <TableHead></TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {filteredCodes.length === 0 ? (
                        <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Chưa có mã giới thiệu</TableCell></TableRow>
                      ) : filteredCodes.map(c => (
                        <TableRow key={c.id}>
                          <TableCell className="font-mono font-bold text-primary">{c.code}</TableCell>
                          <TableCell className="text-xs font-mono">{c.user_id?.slice(0, 12)}...</TableCell>
                          <TableCell><Badge variant="outline">{c.commission_percent}%</Badge></TableCell>
                          <TableCell>{c.total_referrals || 0}</TableCell>
                          <TableCell className="font-medium">{formatVND(c.total_earned || 0)}</TableCell>
                          <TableCell>{c.is_active ? <Badge>Hoạt động</Badge> : <Badge variant="secondary">Tắt</Badge>}</TableCell>
                          <TableCell className="text-xs">{formatDate(c.created_at)}</TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openEdit(c)}><Edit className="h-4 w-4" /></Button>
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteCode(c.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Earnings Tab */}
          <TabsContent value="earnings" className="space-y-3">
            <Card>
              <CardContent className="p-0">
                <div className="space-y-2 p-3 md:hidden">
                  {earnings.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">Chưa có hoa hồng</p>
                  ) : earnings.map(e => (
                    <div key={e.id} className="p-3 rounded-lg border border-border/50">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-sm text-primary">{formatVND(e.amount)}</span>
                        <Badge variant={e.status === "completed" ? "default" : e.status === "pending" ? "secondary" : "destructive"}>
                          {e.status === "completed" ? "Đã trả" : e.status === "pending" ? "Chờ duyệt" : "Từ chối"}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{formatDate(e.created_at)} — {e.commission_percent}%</p>
                      {e.status === "pending" && (
                        <div className="flex gap-1 mt-2 justify-end">
                          <Button size="sm" variant="outline" className="h-7" onClick={() => updateEarningStatus(e.id, "completed")}>
                            <CheckCircle className="h-3 w-3 mr-1" /> Duyệt
                          </Button>
                          <Button size="sm" variant="outline" className="h-7 text-destructive" onClick={() => updateEarningStatus(e.id, "rejected")}>
                            <XCircle className="h-3 w-3 mr-1" /> Từ chối
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>Referrer</TableHead>
                      <TableHead>Đơn hàng</TableHead>
                      <TableHead>Hoa hồng</TableHead>
                      <TableHead>%</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead>Ngày</TableHead>
                      <TableHead></TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {earnings.length === 0 ? (
                        <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">Chưa có hoa hồng</TableCell></TableRow>
                      ) : earnings.map(e => (
                        <TableRow key={e.id}>
                          <TableCell className="font-mono text-xs">{e.referrer_id?.slice(0, 8)}...</TableCell>
                          <TableCell className="font-mono text-xs">{e.order_id?.slice(0, 8) || "—"}...</TableCell>
                          <TableCell className="font-bold text-primary">{formatVND(e.amount)}</TableCell>
                          <TableCell>{e.commission_percent}%</TableCell>
                          <TableCell>
                            <Badge variant={e.status === "completed" ? "default" : e.status === "pending" ? "secondary" : "destructive"}>
                              {e.status === "completed" ? "Đã trả" : e.status === "pending" ? "Chờ duyệt" : "Từ chối"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">{formatDate(e.created_at)}</TableCell>
                          <TableCell>
                            {e.status === "pending" && (
                              <div className="flex gap-1">
                                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => updateEarningStatus(e.id, "completed")}>
                                  <CheckCircle className="h-4 w-4 text-green-600" />
                                </Button>
                                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => updateEarningStatus(e.id, "rejected")}>
                                  <XCircle className="h-4 w-4 text-destructive" />
                                </Button>
                              </div>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Bank Accounts Tab - from users */}
          <TabsContent value="banks" className="space-y-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <Landmark className="h-4 w-4 text-primary" /> Tài khoản ngân hàng của người dùng
                </CardTitle>
                <CardDescription>Người dùng tự thêm để nhận hoa hồng — tự động hiển thị ở đây</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="space-y-2 p-3 md:hidden">
                  {bankAccounts.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">Chưa có người dùng nào thêm tài khoản ngân hàng</p>
                  ) : bankAccounts.map(b => (
                    <div key={b.id} className="p-3 rounded-lg border border-border/50">
                      <p className="font-semibold text-sm">{b.bank_name}</p>
                      <p className="font-mono text-sm">{b.account_number}</p>
                      <p className="text-xs text-muted-foreground">{b.account_holder}</p>
                      <p className="text-[10px] text-muted-foreground mt-1">User: {b.user_id?.slice(0, 12)}... • {formatDate(b.created_at)}</p>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>User ID</TableHead>
                      <TableHead>Ngân hàng</TableHead>
                      <TableHead>Số tài khoản</TableHead>
                      <TableHead>Chủ TK</TableHead>
                      <TableHead>Ngày thêm</TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {bankAccounts.length === 0 ? (
                        <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Chưa có tài khoản ngân hàng nào</TableCell></TableRow>
                      ) : bankAccounts.map(b => (
                        <TableRow key={b.id}>
                          <TableCell className="font-mono text-xs">{b.user_id?.slice(0, 12)}...</TableCell>
                          <TableCell className="font-medium">{b.bank_name}</TableCell>
                          <TableCell className="font-mono">{b.account_number}</TableCell>
                          <TableCell>{b.account_holder}</TableCell>
                          <TableCell className="text-xs">{formatDate(b.created_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Withdrawals Tab */}
          <TabsContent value="withdrawals" className="space-y-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base flex items-center gap-2">
                  <ArrowDownToLine className="h-4 w-4 text-primary" /> Yêu cầu rút tiền hoa hồng
                </CardTitle>
                <CardDescription>Duyệt hoặc từ chối yêu cầu rút tiền từ người dùng</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="space-y-2 p-3 md:hidden">
                  {withdrawals.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">Chưa có yêu cầu rút tiền</p>
                  ) : withdrawals.map(w => (
                    <div key={w.id} className={`p-3 rounded-lg border ${w.status === "pending" ? "border-yellow-500/30 bg-yellow-500/5" : "border-border/50"}`}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-primary">{formatVND(w.amount)}</span>
                        <Badge variant={w.status === "completed" ? "default" : w.status === "pending" ? "secondary" : "destructive"}>
                          {w.status === "completed" ? "Đã chuyển" : w.status === "pending" ? "Chờ duyệt" : "Từ chối"}
                        </Badge>
                      </div>
                      <div className="text-xs text-muted-foreground space-y-0.5">
                        <p>User: {w.user_id?.slice(0, 12)}...</p>
                        <p>{w.bank_name} — {w.account_number} — {w.account_holder}</p>
                        <p>{formatDate(w.created_at)}</p>
                      </div>
                      {w.status === "pending" && (
                        <div className="flex gap-1 mt-2 justify-end">
                          <Button size="sm" variant="outline" className="h-7" onClick={() => openWithdrawNote(w)}>
                            <Settings className="h-3 w-3 mr-1" /> Xử lý
                          </Button>
                        </div>
                      )}
                      {w.admin_note && <p className="text-xs mt-1 italic text-muted-foreground">Ghi chú: {w.admin_note}</p>}
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader><TableRow>
                      <TableHead>User ID</TableHead>
                      <TableHead>Số tiền</TableHead>
                      <TableHead>Ngân hàng</TableHead>
                      <TableHead>STK</TableHead>
                      <TableHead>Chủ TK</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead>Ngày</TableHead>
                      <TableHead></TableHead>
                    </TableRow></TableHeader>
                    <TableBody>
                      {withdrawals.length === 0 ? (
                        <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">Chưa có yêu cầu rút tiền</TableCell></TableRow>
                      ) : withdrawals.map(w => (
                        <TableRow key={w.id} className={w.status === "pending" ? "bg-yellow-500/5" : ""}>
                          <TableCell className="font-mono text-xs">{w.user_id?.slice(0, 12)}...</TableCell>
                          <TableCell className="font-bold text-primary">{formatVND(w.amount)}</TableCell>
                          <TableCell>{w.bank_name}</TableCell>
                          <TableCell className="font-mono text-xs">{w.account_number}</TableCell>
                          <TableCell>{w.account_holder}</TableCell>
                          <TableCell>
                            <Badge variant={w.status === "completed" ? "default" : w.status === "pending" ? "secondary" : "destructive"}>
                              {w.status === "completed" ? "Đã chuyển" : w.status === "pending" ? "Chờ duyệt" : "Từ chối"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">{formatDate(w.created_at)}</TableCell>
                          <TableCell>
                            {w.status === "pending" && (
                              <Button size="sm" variant="outline" className="h-8" onClick={() => openWithdrawNote(w)}>
                                <Settings className="h-3.5 w-3.5 mr-1" /> Xử lý
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Edit Code Dialog */}
      <Dialog open={editDialog} onOpenChange={setEditDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Chỉnh sửa mã giới thiệu</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Mã giới thiệu</Label>
              <Input value={codeForm.code} onChange={e => setCodeForm({ ...codeForm, code: e.target.value.toUpperCase() })} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Hoa hồng (%)</Label>
                <Input type="number" value={codeForm.commission_percent} onChange={e => setCodeForm({ ...codeForm, commission_percent: e.target.value })} min="0" max="50" step="0.5" />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <Switch checked={codeForm.is_active} onCheckedChange={v => setCodeForm({ ...codeForm, is_active: v })} />
                <Label>Kích hoạt</Label>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Số người GT</Label>
                <Input type="number" value={codeForm.total_referrals} onChange={e => setCodeForm({ ...codeForm, total_referrals: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label>Tổng thu nhập</Label>
                <Input type="number" value={codeForm.total_earned} onChange={e => setCodeForm({ ...codeForm, total_earned: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog(false)}>Hủy</Button>
            <Button onClick={saveCode}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Code Dialog */}
      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Tạo mã giới thiệu mới</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>User ID (tuỳ chọn)</Label>
              <Input value={createForm.user_id} onChange={e => setCreateForm({ ...createForm, user_id: e.target.value })} placeholder="Để trống nếu tạo mã chung" />
            </div>
            <div className="space-y-2">
              <Label>Mã giới thiệu</Label>
              <Input value={createForm.code} onChange={e => setCreateForm({ ...createForm, code: e.target.value.toUpperCase() })} placeholder="VD: REFVIP2024" />
            </div>
            <div className="space-y-2">
              <Label>Hoa hồng (%)</Label>
              <Input type="number" value={createForm.commission_percent} onChange={e => setCreateForm({ ...createForm, commission_percent: e.target.value })} min="0" max="50" step="0.5" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateDialog(false)}>Hủy</Button>
            <Button onClick={createCode} disabled={!createForm.code}>Tạo mã</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Withdrawal Process Dialog */}
      <Dialog open={withdrawNoteDialog} onOpenChange={setWithdrawNoteDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Xử lý yêu cầu rút tiền</DialogTitle></DialogHeader>
          {selectedWithdrawal && (
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-muted/50 space-y-2">
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Số tiền:</span>
                  <span className="font-bold text-primary">{formatVND(selectedWithdrawal.amount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Ngân hàng:</span>
                  <span className="font-medium">{selectedWithdrawal.bank_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Số TK:</span>
                  <span className="font-mono">{selectedWithdrawal.account_number}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-sm text-muted-foreground">Chủ TK:</span>
                  <span className="font-medium">{selectedWithdrawal.account_holder}</span>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Ghi chú admin (tuỳ chọn)</Label>
                <Textarea value={adminNote} onChange={e => setAdminNote(e.target.value)} placeholder="VD: Đã chuyển khoản lúc 14h30..." rows={2} />
              </div>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={() => updateWithdrawal(selectedWithdrawal.id, "completed")}>
                  <CheckCircle className="h-4 w-4 mr-1" /> Duyệt & đã chuyển
                </Button>
                <Button variant="destructive" className="flex-1" onClick={() => updateWithdrawal(selectedWithdrawal.id, "rejected")}>
                  <XCircle className="h-4 w-4 mr-1" /> Từ chối
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

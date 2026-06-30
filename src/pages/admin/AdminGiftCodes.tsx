import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Edit, Trash2, Search, Tag, Gift, RefreshCw, Copy, List,
  CheckCircle, XCircle, Calendar, Hash, Percent, DollarSign
} from "lucide-react";
import SweetAlert from "@/components/SweetAlert";

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN").format(n);
const formatDate = (d: string) =>
  new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AdminGiftCodes() {
  const { toast } = useToast();
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });
  const showAlert = (type: "success" | "error" | "warning", title: string, description: string) => setSweetAlert({ open: true, type, title, description });

  const [codes, setCodes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState("all");

  // Dialog
  const [dialog, setDialog] = useState(false);
  const [editCode, setEditCode] = useState<any | null>(null);
  const [form, setForm] = useState({
    code: "",
    type: "discount" as "discount" | "gift",
    value: "",
    is_active: true,
    max_uses: "1",
    min_order: "0",
    max_discount: "0",
    expires_at: "",
  });

  useEffect(() => { fetchCodes(); }, []);

  const fetchCodes = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("gift_codes" as any)
      .select("*")
      .order("created_at", { ascending: false });
    setCodes(data || []);
    setLoading(false);
  };

  const openDialog = (c?: any) => {
    setEditCode(c || null);
    setForm({
      code: c?.code || "",
      type: c?.type || "discount",
      value: c?.value ? String(c.value) : "",
      is_active: c?.is_active ?? true,
      max_uses: c?.max_uses ? String(c.max_uses) : "1",
      min_order: c?.min_order ? String(c.min_order) : "0",
      max_discount: c?.max_discount ? String(c.max_discount) : "0",
      expires_at: c?.expires_at ? new Date(c.expires_at).toISOString().slice(0, 16) : "",
    });
    setDialog(true);
  };

  const saveCode = async () => {
    const codesInput = form.code.trim().toUpperCase();
    if (!codesInput) { toast({ title: "Vui lòng nhập mã code", variant: "destructive" }); return; }
    if (!form.value || parseFloat(form.value) <= 0) { toast({ title: "Vui lòng nhập giá trị hợp lệ", variant: "destructive" }); return; }

    const payload: any = {
      type: form.type,
      value: parseFloat(form.value),
      is_active: form.is_active,
      max_uses: parseInt(form.max_uses) || 1,
      min_order: parseFloat(form.min_order) || 0,
      max_discount: parseFloat(form.max_discount) || 0,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
    };

    if (editCode) {
      payload.code = codesInput;
      const { error } = await supabase.from("gift_codes" as any).update(payload).eq("id", editCode.id);
      if (error) { showAlert("error", "Lỗi", error.message); return; }
      showAlert("success", "Đã cập nhật", `Mã ${codesInput} đã được cập nhật`);
    } else {
      const codeList = codesInput.split("|").map(c => c.trim()).filter(Boolean);
      const inserts = codeList.map(c => ({ ...payload, code: c }));
      const { error } = await supabase.from("gift_codes" as any).insert(inserts);
      if (error) { showAlert("error", "Lỗi", error.message); return; }
      showAlert("success", "Đã thêm", `${codeList.length} mã đã được tạo thành công`);
    }

    setDialog(false);
    fetchCodes();
  };

  const deleteCode = async (id: string) => {
    const { error } = await supabase.from("gift_codes" as any).delete().eq("id", id);
    if (error) { showAlert("error", "Lỗi", error.message); return; }
    toast({ title: "Đã xóa mã thành công" });
    fetchCodes();
  };

  const toggleActive = async (id: string, current: boolean) => {
    await supabase.from("gift_codes" as any).update({ is_active: !current }).eq("id", id);
    toast({ title: !current ? "Đã kích hoạt" : "Đã tắt" });
    fetchCodes();
  };

  const filtered = codes.filter((c) => {
    const matchSearch = !search || c.code.toLowerCase().includes(search.toLowerCase());
    const matchType = filterType === "all" || c.type === filterType;
    return matchSearch && matchType;
  });

  const stats = {
    total: codes.length,
    discount: codes.filter(c => c.type === "discount").length,
    gift: codes.filter(c => c.type === "gift").length,
    active: codes.filter(c => c.is_active).length,
  };

  return (
    <AdminLayout>
      <SweetAlert open={sweetAlert.open} type={sweetAlert.type} title={sweetAlert.title} description={sweetAlert.description} onClose={() => setSweetAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Tag className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Mã Giảm Giá</h1>
              <p className="text-xs text-muted-foreground">{stats.total} mã · {stats.active} đang hoạt động</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => openDialog()} className="gap-1.5">
              <Plus className="h-4 w-4" /> Thêm mới
            </Button>
            <Button variant="outline" size="sm" onClick={fetchCodes} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />Làm mới
            </Button>
          </div>
        </div>

        {/* Stats cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "Tổng mã", value: stats.total, icon: Hash, color: "text-primary" },
            { label: "Mã giảm giá", value: stats.discount, icon: Percent, color: "text-blue-500" },
            { label: "Mã quà tặng", value: stats.gift, icon: Gift, color: "text-amber-500" },
            { label: "Đang hoạt động", value: stats.active, icon: CheckCircle, color: "text-emerald-500" },
          ].map((s) => (
            <Card key={s.label}>
              <CardContent className="p-3 sm:p-4 flex items-center gap-3">
                <div className={`h-9 w-9 rounded-lg bg-muted flex items-center justify-center shrink-0`}>
                  <s.icon className={`h-4 w-4 ${s.color}`} />
                </div>
                <div>
                  <p className="text-lg sm:text-xl font-bold">{s.value}</p>
                  <p className="text-[10px] sm:text-xs text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Info banner */}
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="p-3 sm:p-4 text-xs sm:text-sm text-muted-foreground space-y-1">
            <p>💡 <strong>Mã quà tặng</strong>: mỗi user chỉ được dùng 1 lần, "Giới hạn" là tổng số lần áp dụng.</p>
            <p>💡 Mã code tự động viết hoa. Thêm nhiều mã cùng lúc bằng cú pháp <code className="bg-muted px-1.5 py-0.5 rounded text-[11px] font-mono">CODE1|CODE2|CODE3</code></p>
          </CardContent>
        </Card>

        {/* Filter + Search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <Tabs value={filterType} onValueChange={setFilterType} className="w-full sm:w-auto">
            <TabsList className="w-full sm:w-auto">
              <TabsTrigger value="all" className="gap-1.5 text-xs">
                <List className="h-3 w-3" />Tất cả
                <Badge variant="secondary" className="h-4 px-1.5 text-[9px] ml-1">{stats.total}</Badge>
              </TabsTrigger>
              <TabsTrigger value="discount" className="gap-1.5 text-xs">
                <Percent className="h-3 w-3" />Giảm giá
                <Badge variant="secondary" className="h-4 px-1.5 text-[9px] ml-1">{stats.discount}</Badge>
              </TabsTrigger>
              <TabsTrigger value="gift" className="gap-1.5 text-xs">
                <Gift className="h-3 w-3" />Quà tặng
                <Badge variant="secondary" className="h-4 px-1.5 text-[9px] ml-1">{stats.gift}</Badge>
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Tìm mã..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9" />
          </div>
        </div>

        {/* Table */}
        <Card>
          <CardContent className="p-0">
            <ScrollArea className="w-full">
              <div className="min-w-[700px]">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead className="w-[160px]">Mã code</TableHead>
                      <TableHead className="w-[90px]">Loại</TableHead>
                      <TableHead className="text-right w-[100px]">Giá trị</TableHead>
                      <TableHead className="text-center w-[100px]">Sử dụng</TableHead>
                      <TableHead className="text-center w-[100px]">Đơn tối thiểu</TableHead>
                      <TableHead className="text-center w-[100px]">Giảm tối đa</TableHead>
                      <TableHead className="text-center w-[70px]">Trạng thái</TableHead>
                      <TableHead className="w-[140px]">Thời gian</TableHead>
                      <TableHead className="text-right w-[80px]">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      Array.from({ length: 3 }).map((_, i) => (
                        <TableRow key={i}>
                          {Array.from({ length: 9 }).map((_, j) => (
                            <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : filtered.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-12">
                          <div className="flex flex-col items-center gap-2 text-muted-foreground">
                            <Tag className="h-8 w-8 opacity-30" />
                            <p className="text-sm">Không có mã nào phù hợp</p>
                          </div>
                        </TableCell>
                      </TableRow>
                    ) : filtered.map((c) => {
                      const isExpired = c.expires_at && new Date(c.expires_at) < new Date();
                      const isUsedUp = c.used_count >= c.max_uses;
                      return (
                        <TableRow key={c.id} className={(!c.is_active || isExpired || isUsedUp) ? "opacity-60" : ""}>
                          <TableCell>
                            <div className="flex items-center gap-1.5">
                              <code className="text-xs font-bold bg-muted px-2 py-1 rounded font-mono tracking-wide">{c.code}</code>
                              <Button
                                variant="ghost" size="icon" className="h-6 w-6 shrink-0"
                                onClick={() => { navigator.clipboard.writeText(c.code); toast({ title: "Đã copy mã " + c.code }); }}
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant={c.type === "gift" ? "default" : "secondary"} className="text-[10px] gap-1">
                              {c.type === "gift" ? <><Gift className="h-3 w-3" />Quà tặng</> : <><Percent className="h-3 w-3" />Giảm giá</>}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <span className="font-bold text-sm">
                              {c.type === "gift" ? formatVND(c.value) + "₫" : c.value + "%"}
                            </span>
                          </TableCell>
                          <TableCell className="text-center">
                            <div className="flex flex-col items-center">
                              <span className={`font-semibold text-sm ${isUsedUp ? "text-destructive" : ""}`}>
                                {c.used_count}/{c.max_uses}
                              </span>
                              {/* Mini progress bar */}
                              <div className="w-12 h-1 bg-muted rounded-full mt-1 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${isUsedUp ? "bg-destructive" : "bg-primary"}`}
                                  style={{ width: `${Math.min((c.used_count / c.max_uses) * 100, 100)}%` }}
                                />
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-center text-xs text-muted-foreground">
                            {c.min_order > 0 ? formatVND(c.min_order) + "₫" : "—"}
                          </TableCell>
                          <TableCell className="text-center text-xs text-muted-foreground">
                            {c.max_discount > 0 ? formatVND(c.max_discount) + "₫" : "—"}
                          </TableCell>
                          <TableCell className="text-center">
                            <button
                              onClick={() => toggleActive(c.id, c.is_active)}
                              className="inline-flex items-center justify-center transition-transform hover:scale-110"
                              title={c.is_active ? "Nhấn để tắt" : "Nhấn để bật"}
                            >
                              {c.is_active ? (
                                <CheckCircle className="h-5 w-5 text-emerald-500" />
                              ) : (
                                <XCircle className="h-5 w-5 text-muted-foreground" />
                              )}
                            </button>
                          </TableCell>
                          <TableCell>
                            <div className="text-xs space-y-0.5">
                              <div className="flex items-center gap-1 text-muted-foreground">
                                <Calendar className="h-3 w-3" />
                                {formatDate(c.created_at)}
                              </div>
                              {c.expires_at && (
                                <div className={`flex items-center gap-1 ${isExpired ? "text-destructive" : "text-amber-500"}`}>
                                  <Calendar className="h-3 w-3" />
                                  HH: {formatDate(c.expires_at)}
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openDialog(c)} title="Sửa">
                                <Edit className="h-3.5 w-3.5" />
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteCode(c.id)} title="Xóa">
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </ScrollArea>
            {filtered.length > 0 && (
              <div className="border-t px-4 py-2 text-xs text-muted-foreground text-right">
                Hiển thị {filtered.length} / {codes.length} mã
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* ========== ADD/EDIT DIALOG ========== */}
      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {editCode ? <Edit className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {editCode ? "Chỉnh sửa mã" : "Thêm mã mới"}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {editCode ? "Cập nhật thông tin mã giảm giá / quà tặng" : "Tạo mới mã giảm giá hoặc mã quà tặng cho người dùng"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
            {/* Code input */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Tag className="h-3.5 w-3.5" />Mã code
              </Label>
              <Input
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder={editCode ? "MÃ CODE" : "CODE1|CODE2|CODE3"}
                className="font-mono tracking-wider uppercase"
              />
              {!editCode && (
                <p className="text-[11px] text-muted-foreground bg-muted/50 px-3 py-2 rounded-lg">
                  💡 Nhập nhiều mã cùng lúc, ngăn cách bởi dấu <code className="font-mono font-bold">|</code>
                </p>
              )}
            </div>

            {/* Type + Value row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" />Loại mã
                </Label>
                <Select value={form.type} onValueChange={(v: "discount" | "gift") => setForm({ ...form, type: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="discount">
                      <span className="flex items-center gap-1.5"><Percent className="h-3.5 w-3.5" />Giảm giá (%)</span>
                    </SelectItem>
                    <SelectItem value="gift">
                      <span className="flex items-center gap-1.5"><Gift className="h-3.5 w-3.5" />Quà tặng (VND)</span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <DollarSign className="h-3.5 w-3.5" />
                  {form.type === "discount" ? "Phần trăm (%)" : "Số tiền (VND)"}
                </Label>
                <Input
                  type="number"
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                  placeholder={form.type === "discount" ? "VD: 10" : "VD: 50000"}
                />
              </div>
            </div>

            {/* Status + Max uses row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Trạng thái</Label>
                <Select value={form.is_active ? "true" : "false"} onValueChange={(v) => setForm({ ...form, is_active: v === "true" })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">
                      <span className="flex items-center gap-1.5"><CheckCircle className="h-3.5 w-3.5 text-emerald-500" />Hoạt động</span>
                    </SelectItem>
                    <SelectItem value="false">
                      <span className="flex items-center gap-1.5"><XCircle className="h-3.5 w-3.5 text-destructive" />Tắt</span>
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Giới hạn sử dụng</Label>
                <Input
                  type="number"
                  value={form.max_uses}
                  onChange={(e) => setForm({ ...form, max_uses: e.target.value })}
                  placeholder="1"
                />
              </div>
            </div>

            {/* Min order + Max discount row */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>Đơn tối thiểu (VND)</Label>
                <Input
                  type="number"
                  value={form.min_order}
                  onChange={(e) => setForm({ ...form, min_order: e.target.value })}
                  placeholder="0 = không giới hạn"
                />
              </div>
              <div className="space-y-2">
                <Label>Giảm tối đa (VND)</Label>
                <Input
                  type="number"
                  value={form.max_discount}
                  onChange={(e) => setForm({ ...form, max_discount: e.target.value })}
                  placeholder="0 = không giới hạn"
                />
              </div>
            </div>

            {/* Expiry */}
            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />Hết hạn (tùy chọn)
              </Label>
              <Input
                type="datetime-local"
                value={form.expires_at}
                onChange={(e) => setForm({ ...form, expires_at: e.target.value })}
              />
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button variant="outline" onClick={() => setDialog(false)}>Hủy</Button>
            <Button onClick={saveCode} className="gap-1.5">
              {editCode ? <><Edit className="h-3.5 w-3.5" />Cập nhật</> : <><Plus className="h-3.5 w-3.5" />Tạo mã</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

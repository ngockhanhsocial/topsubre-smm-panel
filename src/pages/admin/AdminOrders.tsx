import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { Search, ShoppingCart, Clock, CheckCircle, XCircle, AlertTriangle, RefreshCw, Play, Ban, Eye, Calendar, Filter, Trash2, CheckSquare, FileText } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import SweetAlert from "@/components/SweetAlert";

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);
const formatDate = (d: string) => new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const statuses = ["all", "pending", "scheduled", "processing", "completed", "cancelled", "partial", "refunded"];

const statusConfig: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; icon: React.ElementType }> = {
  pending: { label: "Chờ xử lý", variant: "secondary", icon: Clock },
  scheduled: { label: "Đã lên lịch", variant: "outline", icon: Clock },
  processing: { label: "Đang chạy", variant: "outline", icon: RefreshCw },
  completed: { label: "Hoàn thành", variant: "default", icon: CheckCircle },
  partial: { label: "Hoàn 1 phần", variant: "secondary", icon: AlertTriangle },
  cancelled: { label: "Đã hủy", variant: "destructive", icon: XCircle },
  refunded: { label: "Hoàn tiền", variant: "destructive", icon: AlertTriangle },
};

export default function AdminOrders() {
  const { toast } = useToast();
  const [orders, setOrders] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [detailOrder, setDetailOrder] = useState<any | null>(null);
  const [defaultOrderMode, setDefaultOrderMode] = useState("auto");
  const [cancelOrder, setCancelOrder] = useState<any | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<string | null>(null);
  const [bulkLoading, setBulkLoading] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [templates, setTemplates] = useState<any[]>([]);
  const [templateProfilesMap, setTemplateProfilesMap] = useState<Record<string, string>>({});
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });

  useEffect(() => { fetchOrders(); fetchDefaultMode(); fetchTemplates(); }, []);

  const fetchTemplates = async () => {
    const [tRes, pRes] = await Promise.all([
      supabase.from("order_templates").select("*, services(name)").order("created_at", { ascending: false }),
      supabase.from("profiles").select("user_id, username"),
    ]);
    setTemplates(tRes.data || []);
    if (pRes.data) {
      const map: Record<string, string> = {};
      pRes.data.forEach((p: any) => { map[p.user_id] = p.username || "N/A"; });
      setTemplateProfilesMap(map);
    }
  };

  const deleteTemplate = async (id: string) => {
    await supabase.from("order_templates").delete().eq("id", id);
    setTemplates(prev => prev.filter(t => t.id !== id));
    toast({ title: "Đã xóa mẫu đơn" });
  };


  const fetchDefaultMode = async () => {
    const { data } = await supabase.from("site_settings").select("value").eq("key", "default_order_mode").single();
    if (data) setDefaultOrderMode(data.value);
  };

  const fetchOrders = async () => {
    setLoading(true);
    const { data } = await supabase.from("orders").select("*, services(name, order_mode, provider_id, provider_service_id)").order("created_at", { ascending: false }).limit(500);
    setOrders(data || []);
    setLoading(false);
  };

  const notifyOrderStatus = async (order: any, newStatus: string) => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await fetch(`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/telegram-bot`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` },
        body: JSON.stringify({ action: "notify_order_status", user_id: order.user_id, order_id: order.id, status: newStatus, service_name: order.services?.name, charge: order.charge }),
      });
    } catch { /* silent */ }
  };

  const updateStatus = async (orderId: string, newStatus: string) => {
    if (newStatus === "cancelled") {
      const order = orders.find(o => o.id === orderId);
      if (order && order.status !== "cancelled") { setCancelOrder(order); return; }
    }
    const order = orders.find(o => o.id === orderId);
    const { error } = await supabase.from("orders").update({ status: newStatus }).eq("id", orderId);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      setSweetAlert({ open: true, type: "success", title: `Đã cập nhật`, description: `Trạng thái: ${statusConfig[newStatus]?.label || newStatus}` });
      if (order) notifyOrderStatus(order, newStatus);
      fetchOrders();
    }
  };

  const handleCancelWithRefund = async () => {
    if (!cancelOrder) return;
    setCancelLoading(true);
    try {
      const { data: profile } = await supabase.from("profiles").select("balance").eq("user_id", cancelOrder.user_id).single();
      if (!profile) throw new Error("Không tìm thấy người dùng");
      const currentBalance = Number(profile.balance);
      const refundAmount = Number(cancelOrder.charge);
      const newBalance = currentBalance + refundAmount;
      await supabase.from("orders").update({ status: "cancelled" }).eq("id", cancelOrder.id);
      await supabase.from("profiles").update({ balance: newBalance }).eq("user_id", cancelOrder.user_id);
      await supabase.from("transactions").insert({ user_id: cancelOrder.user_id, type: "refund", amount: refundAmount, balance_before: currentBalance, balance_after: newBalance, status: "completed", description: `Hoàn tiền đơn hàng #${cancelOrder.id.slice(0, 8)}` });
      setSweetAlert({ open: true, type: "success", title: "Đã hủy & hoàn tiền", description: `Hoàn ${formatVND(refundAmount)} cho người dùng` });
      notifyOrderStatus(cancelOrder, "cancelled");
      fetchOrders();
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    }
    setCancelLoading(false);
    setCancelOrder(null);
  };

  const approveOrder = async (order: any) => {
    if (!order.services?.provider_id || !order.services?.provider_service_id) {
      await updateStatus(order.id, "processing");
      return;
    }
    setSyncing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/provider-sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` },
        body: JSON.stringify({ action: "place_order", order_id: order.id }),
      });
      const result = await res.json();
      if (result.success) {
        setSweetAlert({ open: true, type: "success", title: "Đã duyệt & gửi API", description: `Provider order: ${result.provider_order_id}` });
        fetchOrders();
      } else {
        toast({ title: "Lỗi API", description: result.error || "Không thể gửi đơn", variant: "destructive" });
      }
    } catch {
      toast({ title: "Lỗi kết nối", variant: "destructive" });
    }
    setSyncing(false);
  };

  const batchCheckStatus = async () => {
    setSyncing(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(`https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/provider-sync`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` },
        body: JSON.stringify({ action: "check_status" }),
      });
      const result = await res.json();
      setSweetAlert({ open: true, type: "success", title: "Đã cập nhật", description: `${result.checked || 0} đơn hàng được cập nhật trạng thái` });
      fetchOrders();
    } catch {
      toast({ title: "Lỗi", variant: "destructive" });
    }
    setSyncing(false);
  };

  const saveDefaultMode = async (mode: string) => {
    setDefaultOrderMode(mode);
    await supabase.from("site_settings").upsert({ key: "default_order_mode", value: mode }, { onConflict: "key" });
    toast({ title: `Chế độ mặc định: ${mode === "auto" ? "Tự động" : "Duyệt tay"}` });
  };

  const handleBulkAction = async (action: string) => {
    setBulkLoading(true);
    const ids = action === "delete_all" ? filtered.map((o: any) => o.id) : Array.from(selectedIds);
    if (ids.length === 0) { setBulkLoading(false); setBulkAction(null); return; }
    try {
      if (action === "approve") {
        for (const id of ids) {
          const order = orders.find(o => o.id === id);
          if (order?.status === "pending") await approveOrder(order);
        }
      } else if (action === "cancel") {
        for (const id of ids) {
          const order = orders.find(o => o.id === id);
          if (order && order.status !== "cancelled") {
            const { data: profile } = await supabase.from("profiles").select("balance").eq("user_id", order.user_id).single();
            if (profile) {
              const cb = Number(profile.balance);
              const ra = Number(order.charge);
              await supabase.from("orders").update({ status: "cancelled" }).eq("id", id);
              await supabase.from("profiles").update({ balance: cb + ra }).eq("user_id", order.user_id);
              await supabase.from("transactions").insert({ user_id: order.user_id, type: "refund", amount: ra, balance_before: cb, balance_after: cb + ra, status: "completed", description: `Hoàn tiền đơn #${id.slice(0, 8)}` });
            }
          }
        }
      } else if (action === "delete_selected" || action === "delete_all") {
        setOrders(prev => prev.filter(o => !ids.includes(o.id)));
        for (const id of ids) {
          await supabase.from("orders").delete().eq("id", id);
        }
      } else {
        for (const id of ids) {
          await supabase.from("orders").update({ status: action }).eq("id", id);
        }
      }
      setSweetAlert({ open: true, type: "success", title: "Xử lý hàng loạt", description: `Đã xử lý ${ids.length} đơn hàng` });
      setSelectedIds(new Set());
      fetchOrders();
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    }
    setBulkLoading(false);
    setBulkAction(null);
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map(o => o.id)));
    }
  };

  const serviceNames = [...new Set(orders.map(o => o.services?.name).filter(Boolean))].sort();

  const stats = {
    total: orders.length,
    pending: orders.filter(o => o.status === "pending").length,
    processing: orders.filter(o => o.status === "processing").length,
    completed: orders.filter(o => o.status === "completed").length,
    partial: orders.filter(o => o.status === "partial").length,
    cancelled: orders.filter(o => o.status === "cancelled").length,
    revenue: orders.filter(o => o.status === "completed").reduce((s, o) => s + Number(o.charge), 0),
  };

  const filtered = orders.filter((o) => {
    const matchSearch = !search || o.id.includes(search) || o.link?.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    const matchService = serviceFilter === "all" || o.services?.name === serviceFilter;
    const matchDateFrom = !dateFrom || new Date(o.created_at) >= new Date(dateFrom);
    const matchDateTo = !dateTo || new Date(o.created_at) <= new Date(dateTo + "T23:59:59");
    return matchSearch && matchStatus && matchService && matchDateFrom && matchDateTo;
  });

  const statsCards = [
    { key: "total", label: "TỔNG", value: stats.total, color: "bg-primary/20 text-primary", icon: ShoppingCart },
    { key: "pending", label: "CHỜ", value: stats.pending, color: "bg-blue-500/20 text-blue-500", icon: Clock },
    { key: "processing", label: "CHẠY", value: stats.processing, color: "bg-orange-500/20 text-orange-500", icon: RefreshCw },
    { key: "completed", label: "XONG", value: stats.completed, color: "bg-emerald-500/20 text-emerald-500", icon: CheckCircle },
    { key: "cancelled", label: "HỦY", value: stats.cancelled, color: "bg-destructive/20 text-destructive", icon: XCircle },
  ];

  return (
    <AdminLayout>
      <SweetAlert open={sweetAlert.open} type={sweetAlert.type} title={sweetAlert.title} description={sweetAlert.description} onClose={() => setSweetAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <ShoppingCart className="h-6 w-6" /> Quản lý đơn hàng
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Doanh thu: <span className="font-bold text-primary">{formatVND(stats.revenue)}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border bg-card">
              <Label className="text-xs whitespace-nowrap">Chế độ:</Label>
              <Select value={defaultOrderMode} onValueChange={saveDefaultMode}>
                <SelectTrigger className="h-8 w-[120px] text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">⚡ Tự động</SelectItem>
                  <SelectItem value="manual">✋ Duyệt tay</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button variant="outline" size="sm" onClick={batchCheckStatus} disabled={syncing}>
              <RefreshCw className={`h-4 w-4 mr-1 ${syncing ? "animate-spin" : ""}`} /> Cập nhật
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {statsCards.map((card) => (
            <Card
              key={card.key}
              className={`cursor-pointer transition-all hover:shadow-md ${statusFilter === card.key || (statusFilter === "all" && card.key === "total") ? "ring-2 ring-primary" : ""}`}
              onClick={() => setStatusFilter(card.key === "total" ? "all" : card.key)}
            >
              <CardContent className="p-3 flex items-center gap-3">
                <div className={`p-2.5 rounded-xl ${card.color}`}>
                  <card.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{card.value}</p>
                  <p className="text-[10px] font-medium text-muted-foreground uppercase">{card.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Tìm ID, link..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 h-9" />
            </div>
            <Button variant={showFilters ? "default" : "outline"} size="sm" onClick={() => setShowFilters(!showFilters)}>
              <Filter className="h-4 w-4 mr-1" /> Bộ lọc
            </Button>
            <Badge variant="secondary">{filtered.length} đơn</Badge>
          </div>

          {/* Advanced Filters */}
          {showFilters && (
            <Card>
              <CardContent className="p-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Dịch vụ</Label>
                    <Select value={serviceFilter} onValueChange={setServiceFilter}>
                      <SelectTrigger className="h-9 text-xs"><SelectValue placeholder="Tất cả" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tất cả dịch vụ</SelectItem>
                        {serviceNames.map(n => <SelectItem key={n} value={n!}>{n}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Trạng thái</Label>
                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                      <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {statuses.map(s => (
                          <SelectItem key={s} value={s}>{s === "all" ? "Tất cả" : statusConfig[s]?.label || s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs flex items-center gap-1"><Calendar className="h-3 w-3" /> Từ ngày</Label>
                    <Input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)} className="h-9 text-xs" />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs flex items-center gap-1"><Calendar className="h-3 w-3" /> Đến ngày</Label>
                    <Input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)} className="h-9 text-xs" />
                  </div>
                </div>
                {(serviceFilter !== "all" || dateFrom || dateTo) && (
                  <Button variant="ghost" size="sm" className="mt-2 text-xs h-7" onClick={() => { setServiceFilter("all"); setDateFrom(""); setDateTo(""); setStatusFilter("all"); }}>
                    ✕ Xóa bộ lọc
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.size > 0 && (
          <Card className="border-primary/50 bg-primary/5">
            <CardContent className="p-3 flex flex-wrap items-center gap-2">
              <Badge variant="default">{selectedIds.size} đơn được chọn</Badge>
              <div className="flex gap-2 ml-auto flex-wrap">
                <Button size="sm" variant="outline" onClick={() => setBulkAction("approve")} disabled={bulkLoading}>
                  <Play className="h-3.5 w-3.5 mr-1" /> Duyệt
                </Button>
                <Button size="sm" variant="outline" onClick={() => setBulkAction("processing")} disabled={bulkLoading}>
                  <RefreshCw className="h-3.5 w-3.5 mr-1" /> Đang chạy
                </Button>
                <Button size="sm" variant="outline" onClick={() => setBulkAction("completed")} disabled={bulkLoading}>
                  <CheckCircle className="h-3.5 w-3.5 mr-1" /> Hoàn thành
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setBulkAction("cancel")} disabled={bulkLoading}>
                  <Ban className="h-3.5 w-3.5 mr-1" /> Hủy & Hoàn tiền
                </Button>
                <Button size="sm" variant="destructive" onClick={() => setBulkAction("delete_selected")} disabled={bulkLoading}>
                  <Trash2 className="h-3.5 w-3.5 mr-1" /> Xóa đã chọn
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setSelectedIds(new Set())}>
                  ✕
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Delete All Bar */}
        <div className="flex justify-end">
          <Button size="sm" variant="destructive" onClick={() => setBulkAction("delete_all")} disabled={bulkLoading || filtered.length === 0}>
            <Trash2 className="h-3.5 w-3.5 mr-1" /> Xóa toàn bộ ({filtered.length} đơn)
          </Button>
        </div>

        {/* Orders Table */}
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <Checkbox checked={filtered.length > 0 && selectedIds.size === filtered.length} onCheckedChange={toggleSelectAll} />
                  </TableHead>
                  <TableHead>ID</TableHead>
                  <TableHead>Dịch vụ</TableHead>
                  <TableHead>Link</TableHead>
                  <TableHead>SL</TableHead>
                  <TableHead>Giá</TableHead>
                  <TableHead>Cảm xúc</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Thời gian</TableHead>
                  <TableHead>Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>{Array.from({ length: 10 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>
                )) : filtered.length === 0 ? (
                  <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">Không có đơn</TableCell></TableRow>
                ) : filtered.map((o) => {
                  const sc = statusConfig[o.status] || { label: o.status, variant: "secondary" as const, icon: Clock };
                  return (
                    <TableRow key={o.id} className={selectedIds.has(o.id) ? "bg-primary/5" : ""}>
                      <TableCell>
                        <Checkbox checked={selectedIds.has(o.id)} onCheckedChange={() => toggleSelect(o.id)} />
                      </TableCell>
                      <TableCell className="font-mono text-xs">{o.id.slice(0, 8)}</TableCell>
                      <TableCell className="text-xs max-w-[150px] truncate">{o.services?.name || "—"}</TableCell>
                      <TableCell className="text-xs max-w-[200px] truncate">{o.link}</TableCell>
                      <TableCell>{o.quantity}</TableCell>
                      <TableCell className="text-xs">{formatVND(o.charge)}</TableCell>
                      <TableCell>
                        {o.reaction ? (
                          <span className="text-base" title={o.reaction}>
                            {({ like: "👍", love: "❤️", care: "🥰", wow: "😮", haha: "😆", sad: "😢", angry: "😡" } as Record<string, string>)[o.reaction] || "—"}
                          </span>
                        ) : <span className="text-muted-foreground text-xs">—</span>}
                      </TableCell>
                      <TableCell><Badge variant={sc.variant}>{sc.label}</Badge></TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{formatDate(o.created_at)}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {o.status === "pending" && (
                            <>
                              <Button variant="ghost" size="icon" title="Duyệt" onClick={() => approveOrder(o)} disabled={syncing}><Play className="h-4 w-4 text-emerald-500" /></Button>
                              <Button variant="ghost" size="icon" title="Hủy" onClick={() => setCancelOrder(o)}><Ban className="h-4 w-4 text-destructive" /></Button>
                            </>
                          )}
                          <Button variant="ghost" size="icon" title="Chi tiết" onClick={() => setDetailOrder(o)}><Eye className="h-4 w-4" /></Button>
                          <Select value={o.status} onValueChange={(v) => updateStatus(o.id, v)}>
                            <SelectTrigger className="h-8 text-xs w-[100px]"><SelectValue /></SelectTrigger>
                            <SelectContent>
                              {statuses.filter(s => s !== "all").map(s => <SelectItem key={s} value={s}>{statusConfig[s]?.label || s}</SelectItem>)}
                            </SelectContent>
                          </Select>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      {/* Order Templates Section */}
      {templates.length > 0 && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2"><FileText className="h-4 w-4 text-primary" />Mẫu đơn hàng ({templates.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-xs">Tên mẫu</TableHead>
                    <TableHead className="text-xs">User</TableHead>
                    <TableHead className="text-xs">Dịch vụ</TableHead>
                    <TableHead className="text-xs text-right">SL</TableHead>
                    <TableHead className="text-xs">Link</TableHead>
                    <TableHead className="text-xs">Ngày tạo</TableHead>
                    <TableHead className="text-xs w-16"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {templates.slice(0, 50).map(t => (
                    <TableRow key={t.id}>
                      <TableCell className="text-xs font-medium">{t.name}</TableCell>
                      <TableCell className="text-xs">{templateProfilesMap[t.user_id] || t.user_id.slice(0, 8)}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{t.services?.name || "—"}</TableCell>
                      <TableCell className="text-xs text-right">{t.quantity}</TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[150px] truncate">{t.link || "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{formatDate(t.created_at)}</TableCell>
                      <TableCell>
                        <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => deleteTemplate(t.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Detail Dialog */}
      <Dialog open={!!detailOrder} onOpenChange={() => setDetailOrder(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Chi tiết đơn hàng</DialogTitle>
            <DialogDescription>Thông tin chi tiết đơn hàng</DialogDescription>
          </DialogHeader>
          {detailOrder && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><span className="text-muted-foreground">ID:</span> <span className="font-mono">{detailOrder.id.slice(0, 12)}</span></div>
                <div><span className="text-muted-foreground">Trạng thái:</span> <Badge variant={statusConfig[detailOrder.status]?.variant || "secondary"}>{statusConfig[detailOrder.status]?.label || detailOrder.status}</Badge></div>
                <div><span className="text-muted-foreground">Dịch vụ:</span> {detailOrder.services?.name || "—"}</div>
                <div><span className="text-muted-foreground">Số lượng:</span> {detailOrder.quantity}</div>
                <div><span className="text-muted-foreground">Chi phí:</span> {formatVND(detailOrder.charge)}</div>
                {detailOrder.reaction && <div><span className="text-muted-foreground">Cảm xúc:</span> {detailOrder.reaction}</div>}
              </div>
              <div><span className="text-muted-foreground">Link:</span> <a href={detailOrder.link} target="_blank" className="text-primary underline break-all">{detailOrder.link}</a></div>
              {detailOrder.provider_order_id && <div><span className="text-muted-foreground">Provider ID:</span> <span className="font-mono">{detailOrder.provider_order_id}</span></div>}
              {detailOrder.start_count != null && <div><span className="text-muted-foreground">Start count:</span> {detailOrder.start_count}</div>}
              {detailOrder.remains != null && <div><span className="text-muted-foreground">Remains:</span> {detailOrder.remains}</div>}
              <div><span className="text-muted-foreground">Tạo lúc:</span> {formatDate(detailOrder.created_at)}</div>
              <div><span className="text-muted-foreground">Cập nhật:</span> {formatDate(detailOrder.updated_at)}</div>
            </div>
          )}
          <DialogFooter>
            {detailOrder?.status === "pending" && (
              <Button onClick={() => { approveOrder(detailOrder); setDetailOrder(null); }} disabled={syncing}><Play className="h-4 w-4 mr-2" /> Duyệt đơn</Button>
            )}
            <Button variant="outline" onClick={() => setDetailOrder(null)}>Đóng</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Cancel & Refund Confirmation */}
      <AlertDialog open={!!cancelOrder} onOpenChange={() => setCancelOrder(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy đơn & hoàn tiền?</AlertDialogTitle>
            <AlertDialogDescription>
              Đơn hàng <span className="font-mono font-bold">#{cancelOrder?.id?.slice(0, 8)}</span> sẽ bị hủy và hoàn <span className="font-bold text-primary">{formatVND(cancelOrder?.charge || 0)}</span> về số dư người dùng.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelLoading}>Không</AlertDialogCancel>
            <AlertDialogAction onClick={handleCancelWithRefund} disabled={cancelLoading}>
              {cancelLoading ? "Đang xử lý..." : "Hủy & Hoàn tiền"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Bulk Action Confirm */}
      <AlertDialog open={!!bulkAction} onOpenChange={() => setBulkAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{bulkAction === "delete_all" || bulkAction === "delete_selected" ? "⚠️ Xác nhận xóa đơn hàng" : "Xác nhận xử lý hàng loạt"}</AlertDialogTitle>
            <AlertDialogDescription>
              {bulkAction === "delete_all" ? (
                <>Bạn sắp <span className="font-bold text-destructive">xóa vĩnh viễn toàn bộ {filtered.length} đơn hàng</span> đang hiển thị. Hành động này không thể hoàn tác!</>
              ) : bulkAction === "delete_selected" ? (
                <>Bạn sắp <span className="font-bold text-destructive">xóa vĩnh viễn {selectedIds.size} đơn hàng</span> đã chọn. Hành động này không thể hoàn tác!</>
              ) : (
                <>Bạn sắp thực hiện hành động "{bulkAction === "approve" ? "Duyệt" : bulkAction === "cancel" ? "Hủy & Hoàn tiền" : statusConfig[bulkAction || ""]?.label || bulkAction}" cho <span className="font-bold">{selectedIds.size}</span> đơn hàng. Hành động này không thể hoàn tác.</>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={bulkLoading}>Hủy bỏ</AlertDialogCancel>
            <AlertDialogAction onClick={() => bulkAction && handleBulkAction(bulkAction)} disabled={bulkLoading}>
              {bulkLoading ? "Đang xử lý..." : "Xác nhận"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}

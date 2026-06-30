import { useState, useMemo, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import {
  Download, Search, ChevronDown, Copy, Eye, MessageSquare,
  RefreshCw, Users, Wallet, ShoppingCart, RotateCcw, Gift,
  Trash2, Edit
} from "lucide-react";
import { toast } from "@/hooks/use-toast";

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN").format(n);
const formatDateTime = (d: string) => {
  const date = new Date(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

const typeConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  deposit: { label: "Nạp tiền", color: "bg-indigo-500", icon: Wallet },
  order: { label: "Mua DV", color: "bg-blue-500", icon: ShoppingCart },
  refund: { label: "Hoàn tiền", color: "bg-orange-500", icon: RotateCcw },
  gift_code: { label: "Gift Code", color: "bg-green-500", icon: Gift },
  lucky_wheel: { label: "Vòng quay", color: "bg-purple-500", icon: Gift },
};

const statusConfig: Record<string, { label: string; color: string }> = {
  completed: { label: "Đã xong", color: "bg-amber-400 text-amber-900" },
  pending: { label: "Chờ xử lý", color: "bg-yellow-400 text-yellow-900" },
  processing: { label: "Đang chạy", color: "bg-blue-500 text-white" },
  cancelled: { label: "Đã hủy", color: "bg-red-500 text-white" },
  partial: { label: "Một phần", color: "bg-orange-400 text-orange-900" },
};

interface ActivityItem {
  id: string;
  source: "transaction" | "order";
  stt: number;
  username: string;
  userId: string;
  type: string;
  content: string;
  quantity: number;
  ran: number;
  money: { before: number; amount: number; after: number; isPlus: boolean };
  status: string;
  time: string;
  adminNote: string;
  link: string;
}

export default function AdminActivityLog() {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [userFilter, setUserFilter] = useState("");
  const [perPage, setPerPage] = useState(25);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Note dialog
  const [noteDialog, setNoteDialog] = useState(false);
  const [noteTarget, setNoteTarget] = useState<ActivityItem | null>(null);
  const [noteText, setNoteText] = useState("");
  const [saving, setSaving] = useState(false);

  // Detail dialog
  const [detailDialog, setDetailDialog] = useState(false);
  const [detailItem, setDetailItem] = useState<ActivityItem | null>(null);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Fetch transactions with profiles
      const { data: txData } = await supabase
        .from("transactions")
        .select("*, profiles!transactions_user_id_fkey(username, full_name)")
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(1000);

      // Fetch orders with profiles and services
      const { data: orderData } = await supabase
        .from("orders")
        .select("*, services(name), profiles!orders_user_id_fkey(username, full_name)")
        .order("created_at", { ascending: false })
        .limit(1000);

      const items: ActivityItem[] = [];

      // Process transactions
      (txData || []).forEach((tx: any) => {
        if (tx.type === "order") return;
        let actType = tx.type;
        if (tx.payment_method === "gift_code") actType = "gift_code";
        if (tx.description?.includes("vòng quay") || tx.description?.includes("lucky")) actType = "lucky_wheel";
        const isPlus = tx.type === "deposit" || tx.type === "refund";
        const profile = tx.profiles;

        items.push({
          id: tx.id,
          source: "transaction",
          stt: 0,
          username: profile?.username || profile?.full_name || "—",
          userId: tx.user_id,
          type: actType,
          content: tx.description || "",
          quantity: 1,
          ran: 0,
          money: { before: Number(tx.balance_before), amount: Number(tx.amount), after: Number(tx.balance_after), isPlus },
          status: tx.status,
          time: tx.created_at,
          adminNote: tx.admin_note || "",
          link: "",
        });
      });

      // Process orders
      (orderData || []).forEach((order: any) => {
        const serviceName = order.services?.name || "";
        const profile = order.profiles;
        let actType = "order";
        const nameLower = serviceName.toLowerCase();
        if (nameLower.includes("view") && nameLower.includes("tiktok")) actType = "view_tiktok";
        else if (nameLower.includes("like")) actType = "s_like";
        else if (nameLower.includes("follow")) actType = "s_follow";
        else if (nameLower.includes("comment")) actType = "s_comment";

        items.push({
          id: order.id,
          source: "order",
          stt: 0,
          username: profile?.username || profile?.full_name || "—",
          userId: order.user_id,
          type: actType,
          content: `${serviceName}${order.link ? ` cho ${order.link}` : ""}`,
          quantity: order.quantity,
          ran: order.start_count != null && order.remains != null
            ? order.quantity - (order.remains || 0)
            : order.status === "completed" ? order.quantity : 0,
          money: { before: 0, amount: Number(order.charge), after: 0, isPlus: false },
          status: order.status,
          time: order.created_at,
          adminNote: order.admin_note || "",
          link: order.link || "",
        });
      });

      items.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());
      items.forEach((item, i) => { item.stt = i + 1; });
      setActivities(items);
    } catch (err) {
      console.error(err);
      toast({ title: "Lỗi tải dữ liệu", variant: "destructive" });
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  // Save admin note
  const saveNote = async () => {
    if (!noteTarget) return;
    setSaving(true);
    try {
      const table = noteTarget.source === "transaction" ? "transactions" : "orders";
      const { error } = await supabase
        .from(table)
        .update({ admin_note: noteText } as any)
        .eq("id", noteTarget.id);
      if (error) throw error;

      setActivities(prev => prev.map(a =>
        a.id === noteTarget.id ? { ...a, adminNote: noteText } : a
      ));
      toast({ title: "Đã lưu ghi chú" });
      setNoteDialog(false);
    } catch (err: any) {
      toast({ title: "Lỗi lưu ghi chú", description: err.message, variant: "destructive" });
    }
    setSaving(false);
  };

  // Bulk update notes
  const bulkClearNotes = async () => {
    const items = activities.filter(a => selected.has(a.id));
    for (const item of items) {
      const table = item.source === "transaction" ? "transactions" : "orders";
      await supabase.from(table).update({ admin_note: null } as any).eq("id", item.id);
    }
    setActivities(prev => prev.map(a => selected.has(a.id) ? { ...a, adminNote: "" } : a));
    setSelected(new Set());
    toast({ title: `Đã xóa ghi chú ${items.length} mục` });
  };

  // Filter
  const filtered = useMemo(() => {
    let result = activities;
    if (typeFilter === "deposit") result = result.filter(a => ["deposit", "gift_code", "lucky_wheel"].includes(a.type));
    else if (typeFilter === "refund") result = result.filter(a => a.type === "refund");
    else if (typeFilter === "order") result = result.filter(a => !["deposit", "refund", "gift_code", "lucky_wheel"].includes(a.type));

    if (userFilter.trim()) {
      const u = userFilter.toLowerCase();
      result = result.filter(a => a.username.toLowerCase().includes(u) || a.userId.toLowerCase().includes(u));
    }

    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter(a =>
        a.content.toLowerCase().includes(s) || a.link.toLowerCase().includes(s) ||
        String(a.stt).includes(s) || a.type.toLowerCase().includes(s) || a.adminNote.toLowerCase().includes(s)
      );
    }
    return result;
  }, [activities, typeFilter, userFilter, search]);

  // Stats
  const stats = useMemo(() => ({
    total: activities.length,
    deposits: activities.filter(a => ["deposit", "gift_code", "lucky_wheel"].includes(a.type)).length,
    orders: activities.filter(a => !["deposit", "refund", "gift_code", "lucky_wheel"].includes(a.type)).length,
    refunds: activities.filter(a => a.type === "refund").length,
    withNotes: activities.filter(a => a.adminNote).length,
  }), [activities]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paginated = filtered.slice((page - 1) * perPage, page * perPage);

  const toggleSelect = (id: string) => {
    setSelected(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
  };
  const toggleAll = () => {
    if (selected.size === paginated.length) setSelected(new Set());
    else setSelected(new Set(paginated.map(a => a.id)));
  };

  const copySelected = (field: "stt" | "uid" | "username") => {
    const values = paginated.filter(a => selected.has(a.id)).map(a =>
      field === "stt" ? String(a.stt) : field === "uid" ? a.link : a.username
    );
    navigator.clipboard.writeText(values.join("\n"));
    toast({ title: `Đã sao chép ${values.length} ${field}` });
  };

  const exportCSV = () => {
    const headers = ["STT", "Username", "Loại", "Nội dung", "Số lượng", "Đã chạy", "Số Tiền", "Trạng thái", "Thời Gian", "NoteAdmin"];
    const rows = filtered.map(a => [
      a.stt, a.username, a.type, a.content, a.quantity, a.ran,
      formatVND(a.money.amount), statusConfig[a.status]?.label || a.status, formatDateTime(a.time), a.adminNote,
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.map(v => `"${v}"`).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `admin-activity-log-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getTypeBadge = (type: string) => {
    const cfg = typeConfig[type] || { label: type, color: "bg-indigo-500" };
    return <span className={`inline-block px-2.5 py-1 rounded text-xs font-bold text-white ${cfg.color}`}>{cfg.label}</span>;
  };

  const getStatusBadge = (status: string) => {
    const cfg = statusConfig[status] || { label: status, color: "bg-muted text-muted-foreground" };
    return <span className={`inline-block px-2.5 py-1 rounded text-xs font-bold ${cfg.color}`}>{cfg.label}</span>;
  };

  const renderMoneyCell = (money: ActivityItem["money"]) => (
    <div className="flex flex-col gap-0.5 text-xs">
      {money.before > 0 && (
        <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500 text-white font-bold text-center">{formatVND(money.before)}</span>
      )}
      <span className="text-center font-bold">
        {money.isPlus ? "+" : "-"}{" "}
        <span className={`inline-block px-1.5 py-0.5 rounded font-bold text-white ${money.isPlus ? "bg-emerald-500" : "bg-purple-500"}`}>
          {formatVND(money.amount)}
        </span>
      </span>
      {money.after > 0 && (
        <>
          <span className="text-center">=</span>
          <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500 text-white font-bold text-center">{formatVND(money.after)}</span>
        </>
      )}
    </div>
  );

  return (
    <AdminLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-xl font-bold">Nhật Ký Hoạt Động</h1>
            <p className="text-sm text-muted-foreground">Quản lý toàn bộ hoạt động người dùng</p>
          </div>
          <Button variant="outline" size="sm" onClick={fetchData} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} /> Làm mới
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: "Tổng hoạt động", value: stats.total, icon: Users, color: "text-primary" },
            { label: "Nạp tiền", value: stats.deposits, icon: Wallet, color: "text-emerald-500" },
            { label: "Đơn hàng", value: stats.orders, icon: ShoppingCart, color: "text-blue-500" },
            { label: "Hoàn tiền", value: stats.refunds, icon: RotateCcw, color: "text-orange-500" },
            { label: "Có ghi chú", value: stats.withNotes, icon: MessageSquare, color: "text-red-500" },
          ].map((s, i) => (
            <Card key={i} className="border">
              <CardContent className="p-3 flex items-center gap-3">
                <s.icon className={`h-5 w-5 ${s.color} shrink-0`} />
                <div>
                  <p className="text-lg font-bold">{s.value}</p>
                  <p className="text-[11px] text-muted-foreground">{s.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <Checkbox checked={paginated.length > 0 && selected.size === paginated.length} onCheckedChange={toggleAll} />
              <span className="text-sm font-medium text-primary cursor-pointer" onClick={toggleAll}>Chọn toàn bộ</span>
              {selected.size > 0 && <Badge variant="secondary">{selected.size} đã chọn</Badge>}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1">Hành động <ChevronDown className="h-3.5 w-3.5" /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => copySelected("stt")}><Copy className="h-4 w-4 mr-2" /> Sao chép STT</DropdownMenuItem>
                <DropdownMenuItem onClick={() => copySelected("uid")}><Copy className="h-4 w-4 mr-2" /> Sao chép UID</DropdownMenuItem>
                <DropdownMenuItem onClick={() => copySelected("username")}><Copy className="h-4 w-4 mr-2" /> Sao chép Username</DropdownMenuItem>
                <DropdownMenuItem onClick={bulkClearNotes} className="text-destructive"><Trash2 className="h-4 w-4 mr-2" /> Xóa ghi chú đã chọn</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[180px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Tìm kiếm nội dung, link..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className="pl-9" />
            </div>
            <Input placeholder="Lọc theo username..." value={userFilter} onChange={e => { setUserFilter(e.target.value); setPage(1); }} className="w-[160px]" />

            <Select value={typeFilter} onValueChange={v => { setTypeFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[160px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Loại: Tất cả</SelectItem>
                <SelectItem value="deposit">Lịch sử cộng tiền</SelectItem>
                <SelectItem value="refund">Lịch sử hoàn tiền</SelectItem>
                <SelectItem value="order">Lịch sử mua DV</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              Xem
              <Select value={String(perPage)} onValueChange={v => { setPerPage(Number(v)); setPage(1); }}>
                <SelectTrigger className="w-[70px] h-8"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[10, 25, 50, 100].map(n => <SelectItem key={n} value={String(n)}>{n}</SelectItem>)}
                </SelectContent>
              </Select>
              mục
            </div>
          </div>

          <Button onClick={exportCSV} className="bg-emerald-500 hover:bg-emerald-600 text-white gap-2">
            <Download className="h-4 w-4" /> Xuất dữ liệu (CSV)
          </Button>

          {/* Table */}
          <div className="overflow-x-auto border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="w-8"></TableHead>
                  <TableHead>STT</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Uid/Link</TableHead>
                  <TableHead>Loại</TableHead>
                  <TableHead>Nội dung</TableHead>
                  <TableHead className="text-center">Số lượng</TableHead>
                  <TableHead className="text-center">Đã chạy</TableHead>
                  <TableHead>Số Tiền</TableHead>
                  <TableHead className="text-center">Trạng thái</TableHead>
                  <TableHead>Thời Gian</TableHead>
                  <TableHead>NoteAdmin</TableHead>
                  <TableHead className="text-center">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 13 }).map((_, j) => (
                        <TableCell key={j}><Skeleton className="h-6 w-full" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={13} className="text-center py-10 text-muted-foreground">Không có dữ liệu</TableCell>
                  </TableRow>
                ) : (
                  paginated.map(item => (
                    <TableRow key={item.id} className="hover:bg-muted/30">
                      <TableCell><Checkbox checked={selected.has(item.id)} onCheckedChange={() => toggleSelect(item.id)} /></TableCell>
                      <TableCell className="font-medium">{item.stt}</TableCell>
                      <TableCell>
                        <span className="text-xs font-semibold text-primary">{item.username}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 max-w-[150px]">
                          {item.link && (
                            <button onClick={() => { navigator.clipboard.writeText(item.link); toast({ title: "Đã sao chép" }); }} className="text-primary hover:text-primary/80 shrink-0">
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <span className="truncate text-xs font-medium text-primary">{item.link || "—"}</span>
                        </div>
                      </TableCell>
                      <TableCell>{getTypeBadge(item.type)}</TableCell>
                      <TableCell><span className="text-sm font-semibold text-primary max-w-[180px] block truncate">{item.content || "—"}</span></TableCell>
                      <TableCell className="text-center">
                        <span className="inline-block px-2 py-1 rounded text-xs font-bold text-white bg-pink-500">{formatVND(item.quantity)}</span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="inline-block px-2 py-1 rounded text-xs font-bold text-white bg-emerald-500">{formatVND(item.ran)}</span>
                      </TableCell>
                      <TableCell>{renderMoneyCell(item.money)}</TableCell>
                      <TableCell className="text-center">{getStatusBadge(item.status)}</TableCell>
                      <TableCell>
                        <span className="inline-block px-2 py-1 rounded text-xs font-bold text-white bg-emerald-500 whitespace-nowrap">{formatDateTime(item.time)}</span>
                      </TableCell>
                      <TableCell>
                        {item.adminNote ? (
                          <span className="text-sm font-semibold text-red-500 max-w-[120px] block truncate">{item.adminNote}</span>
                        ) : <span className="text-muted-foreground text-xs">—</span>}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 justify-center">
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setDetailItem(item); setDetailDialog(true); }}>
                            <Eye className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setNoteTarget(item); setNoteText(item.adminNote); setNoteDialog(true); }}>
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2">
            <p className="text-sm text-muted-foreground">
              Đang xem {filtered.length === 0 ? 0 : (page - 1) * perPage + 1} đến {Math.min(page * perPage, filtered.length)} trong tổng số {filtered.length} mục
            </p>
            <div className="flex items-center gap-1">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trước</Button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const p = page <= 3 ? i + 1 : page + i - 2;
                if (p < 1 || p > totalPages) return null;
                return <Button key={p} variant={p === page ? "default" : "outline"} size="sm" onClick={() => setPage(p)} className="min-w-[32px]">{p}</Button>;
              })}
              <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Tiếp</Button>
            </div>
          </div>
        </div>
      </div>

      {/* Note Dialog */}
      <Dialog open={noteDialog} onOpenChange={setNoteDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" /> Ghi chú Admin
            </DialogTitle>
          </DialogHeader>
          {noteTarget && (
            <div className="space-y-3">
              <div className="text-sm space-y-1 bg-muted/50 rounded-lg p-3">
                <p><strong>User:</strong> {noteTarget.username}</p>
                <p><strong>Loại:</strong> {noteTarget.type}</p>
                <p><strong>Nội dung:</strong> {noteTarget.content}</p>
                <p><strong>Thời gian:</strong> {formatDateTime(noteTarget.time)}</p>
              </div>
              <Textarea
                placeholder="Nhập ghi chú admin (VD: Admin trừ tiền, Kiểm tra gian lận...)"
                value={noteText}
                onChange={e => setNoteText(e.target.value)}
                rows={3}
              />
            </div>
          )}
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setNoteDialog(false)}>Hủy</Button>
            <Button onClick={saveNote} disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu ghi chú"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Dialog */}
      <Dialog open={detailDialog} onOpenChange={setDetailDialog}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Chi tiết hoạt động #{detailItem?.stt}</DialogTitle>
          </DialogHeader>
          {detailItem && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground text-xs mb-1">User</p>
                  <p className="font-semibold">{detailItem.username}</p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground text-xs mb-1">Loại</p>
                  {getTypeBadge(detailItem.type)}
                </div>
                <div className="bg-muted/50 rounded-lg p-3 col-span-2">
                  <p className="text-muted-foreground text-xs mb-1">Nội dung</p>
                  <p className="font-semibold text-primary">{detailItem.content}</p>
                </div>
                {detailItem.link && (
                  <div className="bg-muted/50 rounded-lg p-3 col-span-2">
                    <p className="text-muted-foreground text-xs mb-1">Link/UID</p>
                    <p className="font-mono text-xs break-all">{detailItem.link}</p>
                  </div>
                )}
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground text-xs mb-1">Số lượng</p>
                  <span className="inline-block px-2 py-1 rounded text-xs font-bold text-white bg-pink-500">{formatVND(detailItem.quantity)}</span>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground text-xs mb-1">Đã chạy</p>
                  <span className="inline-block px-2 py-1 rounded text-xs font-bold text-white bg-emerald-500">{formatVND(detailItem.ran)}</span>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground text-xs mb-1">Số tiền</p>
                  {renderMoneyCell(detailItem.money)}
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground text-xs mb-1">Trạng thái</p>
                  {getStatusBadge(detailItem.status)}
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground text-xs mb-1">Thời gian</p>
                  <p className="text-xs font-semibold">{formatDateTime(detailItem.time)}</p>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <p className="text-muted-foreground text-xs mb-1">Admin Note</p>
                  <p className={`text-sm font-semibold ${detailItem.adminNote ? "text-red-500" : "text-muted-foreground"}`}>
                    {detailItem.adminNote || "Chưa có"}
                  </p>
                </div>
              </div>
              <Button className="w-full" onClick={() => { setDetailDialog(false); setNoteTarget(detailItem); setNoteText(detailItem.adminNote); setNoteDialog(true); }}>
                <Edit className="h-4 w-4 mr-2" /> Thêm/Sửa ghi chú
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

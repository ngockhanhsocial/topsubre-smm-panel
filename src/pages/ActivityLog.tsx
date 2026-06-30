import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Download, Search, ChevronDown, Copy, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "@/hooks/use-toast";

const formatVND = (n: number) => new Intl.NumberFormat("vi-VN").format(n);
const formatDateTime = (d: string) => {
  const date = new Date(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())} ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

// Map transaction/order types to display config
const typeConfig: Record<string, { label: string; color: string }> = {
  deposit: { label: "payment", color: "bg-indigo-500" },
  order: { label: "order", color: "bg-blue-500" },
  refund: { label: "refund", color: "bg-orange-500" },
  gift_code: { label: "gift_code", color: "bg-green-500" },
  lucky_wheel: { label: "lucky_wheel", color: "bg-purple-500" },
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
  stt: number;
  uid: string;
  type: string;
  content: string;
  quantity: number;
  ran: number;
  money: { before: number; amount: number; after: number; isPlus: boolean };
  status: string;
  time: string;
  adminNote: string;
}

export default function ActivityLog() {
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [perPage, setPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // Fetch transactions
  const { data: transactions, isLoading: loadingTx } = useQuery({
    queryKey: ["activity-transactions", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data } = await supabase
        .from("transactions")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(500);
      return data || [];
    },
    enabled: !!user?.id,
  });

  // Fetch orders
  const { data: orders, isLoading: loadingOrders } = useQuery({
    queryKey: ["activity-orders", user?.id],
    queryFn: async () => {
      if (!user?.id) return [];
      const { data } = await supabase
        .from("orders")
        .select("*, services(name)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(500);
      return data || [];
    },
    enabled: !!user?.id,
  });

  const isLoading = loadingTx || loadingOrders;

  // Merge into unified activity list
  const activities: ActivityItem[] = useMemo(() => {
    const items: ActivityItem[] = [];

    // Transactions (deposit, refund, gift_code)
    (transactions || []).forEach((tx: any) => {
      // Skip order-type transactions (we show orders separately)
      if (tx.type === "order") return;

      let actType = tx.type;
      if (tx.payment_method === "gift_code") actType = "gift_code";
      if (tx.description?.includes("vòng quay") || tx.description?.includes("lucky")) actType = "lucky_wheel";

      const isPlus = tx.type === "deposit" || tx.type === "refund";

      items.push({
        id: tx.id,
        stt: 0,
        uid: "",
        type: actType,
        content: tx.description || "",
        quantity: 1,
        ran: 0,
        money: {
          before: Number(tx.balance_before),
          amount: Number(tx.amount),
          after: Number(tx.balance_after),
          isPlus,
        },
        status: tx.status,
        time: tx.created_at,
        adminNote: tx.admin_note || "",
      });
    });

    // Orders
    (orders || []).forEach((order: any) => {
      const serviceName = order.services?.name || "";
      // Detect type from service name
      let actType = "order";
      const nameLower = serviceName.toLowerCase();
      if (nameLower.includes("view") && nameLower.includes("tiktok")) actType = "view_tiktok";
      else if (nameLower.includes("like")) actType = "s_like";
      else if (nameLower.includes("follow")) actType = "s_follow";
      else if (nameLower.includes("comment")) actType = "s_comment";
      else if (nameLower.includes("share")) actType = "s_share";

      items.push({
        id: order.id,
        stt: 0,
        uid: order.link || "",
        type: actType,
        content: `${serviceName}${order.link ? ` cho ${order.link}` : ""}`,
        quantity: order.quantity,
        ran: order.start_count != null && order.remains != null
          ? order.quantity - (order.remains || 0)
          : order.status === "completed" ? order.quantity : 0,
        money: {
          before: 0,
          amount: Number(order.charge),
          after: 0,
          isPlus: false,
        },
        status: order.status,
        time: order.created_at,
        adminNote: order.admin_note || "",
      });
    });

    // Sort by time desc
    items.sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime());

    // Assign STT
    items.forEach((item, i) => {
      item.stt = i + 1;
    });

    return items;
  }, [transactions, orders]);

  // Filter
  const filtered = useMemo(() => {
    let result = activities;
    if (typeFilter === "deposit") result = result.filter(a => a.type === "deposit" || a.type === "gift_code" || a.type === "lucky_wheel");
    else if (typeFilter === "refund") result = result.filter(a => a.type === "refund");
    else if (typeFilter === "order") result = result.filter(a => !["deposit", "refund", "gift_code", "lucky_wheel"].includes(a.type));

    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter(a =>
        a.content.toLowerCase().includes(s) ||
        a.uid.toLowerCase().includes(s) ||
        String(a.stt).includes(s) ||
        a.type.toLowerCase().includes(s)
      );
    }
    return result;
  }, [activities, typeFilter, search]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paginated = filtered.slice((page - 1) * perPage, page * perPage);

  const toggleSelect = (id: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === paginated.length) setSelected(new Set());
    else setSelected(new Set(paginated.map(a => a.id)));
  };

  const copySelected = (field: "stt" | "uid") => {
    const values = paginated.filter(a => selected.has(a.id)).map(a => field === "stt" ? String(a.stt) : a.uid);
    navigator.clipboard.writeText(values.join("\n"));
    toast({ title: `Đã sao chép ${values.length} ${field === "stt" ? "STT" : "UID"}` });
  };

  const exportCSV = () => {
    const headers = ["STT", "Uid", "Loại", "Nội dung", "Số lượng", "Đã chạy", "Số Tiền", "Trạng thái", "Thời Gian"];
    const rows = filtered.map(a => [
      a.stt, a.uid, a.type, a.content, a.quantity, a.ran,
      formatVND(a.money.amount), statusConfig[a.status]?.label || a.status, formatDateTime(a.time),
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.map(v => `"${v}"`).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nhat-ky-hoat-dong-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const getTypeBadge = (type: string) => {
    const cfg = typeConfig[type] || { label: type, color: "bg-indigo-500" };
    return (
      <span className={`inline-block px-2.5 py-1 rounded text-xs font-bold text-white ${cfg.color}`}>
        {cfg.label}
      </span>
    );
  };

  const getStatusBadge = (status: string) => {
    const cfg = statusConfig[status] || { label: status, color: "bg-muted text-muted-foreground" };
    return (
      <span className={`inline-block px-2.5 py-1 rounded text-xs font-bold ${cfg.color}`}>
        {cfg.label}
      </span>
    );
  };

  const renderMoneyCell = (money: ActivityItem["money"]) => (
    <div className="flex flex-col gap-0.5 text-xs">
      <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500 text-white font-bold text-center">
        {formatVND(money.before)}
      </span>
      <span className="text-center font-bold">
        {money.isPlus ? "+" : "-"}{" "}
        <span className={`inline-block px-1.5 py-0.5 rounded font-bold text-white ${money.isPlus ? "bg-emerald-500" : "bg-purple-500"}`}>
          {formatVND(money.amount)}
        </span>
      </span>
      <span className="text-center">=</span>
      <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-500 text-white font-bold text-center">
        {formatVND(money.after)}
      </span>
    </div>
  );

  return (
    <DashboardLayout>
      <div className="space-y-4">
        <h1 className="text-xl font-bold">Nhật Ký Hoạt Động</h1>

        <div className="bg-card border border-border rounded-xl p-4 space-y-3">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2">
              <Checkbox
                checked={paginated.length > 0 && selected.size === paginated.length}
                onCheckedChange={toggleAll}
              />
              <span className="text-sm font-medium text-primary cursor-pointer" onClick={toggleAll}>
                Chọn toàn bộ
              </span>
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1">
                  Hành động <ChevronDown className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => copySelected("stt")}>
                  <Copy className="h-4 w-4 mr-2" /> Sao chép STT
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => copySelected("uid")}>
                  <Copy className="h-4 w-4 mr-2" /> Sao chép UID
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Search + Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Tìm kiếm"
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
                className="pl-9"
              />
            </div>

            <Select value={typeFilter} onValueChange={v => { setTypeFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[160px]">
                <SelectValue />
              </SelectTrigger>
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
                <SelectTrigger className="w-[70px] h-8">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="10">10</SelectItem>
                  <SelectItem value="25">25</SelectItem>
                  <SelectItem value="50">50</SelectItem>
                  <SelectItem value="100">100</SelectItem>
                </SelectContent>
              </Select>
              mục
            </div>
          </div>

          {/* Export */}
          <Button onClick={exportCSV} className="bg-emerald-500 hover:bg-emerald-600 text-white gap-2">
            <Download className="h-4 w-4" /> Xuất dữ liệu (CSV)
          </Button>

          {/* Table */}
          <div className="overflow-x-auto border rounded-lg">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead className="w-8"></TableHead>
                  <TableHead className="font-semibold">STT</TableHead>
                  <TableHead className="font-semibold">Uid</TableHead>
                  <TableHead className="font-semibold">Loại</TableHead>
                  <TableHead className="font-semibold">Nội dung</TableHead>
                  <TableHead className="font-semibold text-center">Số lượng</TableHead>
                  <TableHead className="font-semibold text-center">Đã chạy</TableHead>
                  <TableHead className="font-semibold">Số Tiền</TableHead>
                  <TableHead className="font-semibold text-center">Trạng thái</TableHead>
                  <TableHead className="font-semibold">Thời Gian</TableHead>
                  <TableHead className="font-semibold">NoteAdmin</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      {Array.from({ length: 11 }).map((_, j) => (
                        <TableCell key={j}><Skeleton className="h-6 w-full" /></TableCell>
                      ))}
                    </TableRow>
                  ))
                ) : paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={11} className="text-center py-10 text-muted-foreground">
                      Không có dữ liệu hoạt động
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map(item => (
                    <TableRow key={item.id} className="hover:bg-muted/30">
                      <TableCell>
                        <Checkbox
                          checked={selected.has(item.id)}
                          onCheckedChange={() => toggleSelect(item.id)}
                        />
                      </TableCell>
                      <TableCell className="font-medium">{item.stt}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 max-w-[180px]">
                          {item.uid && (
                            <button
                              onClick={() => { navigator.clipboard.writeText(item.uid); toast({ title: "Đã sao chép" }); }}
                              className="text-primary hover:text-primary/80 shrink-0"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <span className="truncate text-sm font-medium text-primary">{item.uid || "—"}</span>
                        </div>
                      </TableCell>
                      <TableCell>{getTypeBadge(item.type)}</TableCell>
                      <TableCell>
                        <span className="text-sm font-semibold text-primary max-w-[200px] block truncate">
                          {item.content || "—"}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="inline-block px-2 py-1 rounded text-xs font-bold text-white bg-pink-500">
                          {formatVND(item.quantity)}
                        </span>
                      </TableCell>
                      <TableCell className="text-center">
                        <span className="inline-block px-2 py-1 rounded text-xs font-bold text-white bg-emerald-500">
                          {formatVND(item.ran)}
                        </span>
                      </TableCell>
                      <TableCell>{renderMoneyCell(item.money)}</TableCell>
                      <TableCell className="text-center">{getStatusBadge(item.status)}</TableCell>
                      <TableCell>
                        <span className="inline-block px-2 py-1 rounded text-xs font-bold text-white bg-emerald-500 whitespace-nowrap">
                          {formatDateTime(item.time)}
                        </span>
                      </TableCell>
                      <TableCell>
                        {item.adminNote ? (
                          <span className="text-sm font-semibold text-red-500">{item.adminNote}</span>
                        ) : "—"}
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
              <Button
                variant="outline" size="sm"
                disabled={page <= 1}
                onClick={() => setPage(p => p - 1)}
              >
                Trước
              </Button>
              {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                const p = page <= 3 ? i + 1 : page + i - 2;
                if (p < 1 || p > totalPages) return null;
                return (
                  <Button
                    key={p}
                    variant={p === page ? "default" : "outline"}
                    size="sm"
                    onClick={() => setPage(p)}
                    className="min-w-[32px]"
                  >
                    {p}
                  </Button>
                );
              })}
              <Button
                variant="outline" size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage(p => p + 1)}
              >
                Tiếp
              </Button>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

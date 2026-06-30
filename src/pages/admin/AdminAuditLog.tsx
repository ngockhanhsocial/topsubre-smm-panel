import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollText, Search, RefreshCw, Download, Shield, Clock, User, Settings, ShoppingCart, Wallet, Eye } from "lucide-react";

const formatDateTime = (d: string) => {
  const date = new Date(d);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(date.getHours())}:${pad(date.getMinutes())} ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
};

const actionLabels: Record<string, { label: string; color: string }> = {
  add_role: { label: "Thêm role", color: "bg-emerald-500" },
  remove_role: { label: "Xóa role", color: "bg-red-500" },
  update_permission: { label: "Cập nhật quyền", color: "bg-blue-500" },
  update_user: { label: "Cập nhật user", color: "bg-amber-500" },
  ban_user: { label: "Cấm user", color: "bg-red-500" },
  unban_user: { label: "Bỏ cấm user", color: "bg-emerald-500" },
  delete_user: { label: "Xóa user", color: "bg-red-600" },
  update_balance: { label: "Điều chỉnh số dư", color: "bg-purple-500" },
  update_order: { label: "Cập nhật đơn", color: "bg-blue-500" },
  update_service: { label: "Cập nhật dịch vụ", color: "bg-indigo-500" },
  update_settings: { label: "Cập nhật cài đặt", color: "bg-muted" },
  resolve_security: { label: "Xử lý bảo mật", color: "bg-amber-500" },
  block_ip: { label: "Chặn IP", color: "bg-red-500" },
  unblock_ip: { label: "Bỏ chặn IP", color: "bg-emerald-500" },
};

export default function AdminAuditLog() {
  const { isAdmin } = useAuth();
  const [logs, setLogs] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Map<string, any>>(new Map());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("all");
  const [perPage, setPerPage] = useState(50);
  const [page, setPage] = useState(1);

  const fetchData = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("admin_audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1000);
    
    const logData = data || [];
    setLogs(logData);

    // Fetch admin profiles
    const adminIds = [...new Set(logData.map((l: any) => l.admin_id))];
    if (adminIds.length > 0) {
      const { data: profData } = await supabase.from("profiles").select("user_id, username, full_name").in("user_id", adminIds);
      const map = new Map((profData || []).map(p => [p.user_id, p]));
      setProfiles(map);
    }
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const filtered = useMemo(() => {
    let result = logs;
    if (actionFilter !== "all") result = result.filter(l => l.action === actionFilter);
    if (search.trim()) {
      const s = search.toLowerCase();
      result = result.filter(l => {
        const admin = profiles.get(l.admin_id);
        return (
          l.action?.toLowerCase().includes(s) ||
          l.target_type?.toLowerCase().includes(s) ||
          l.target_id?.toLowerCase().includes(s) ||
          admin?.username?.toLowerCase().includes(s) ||
          JSON.stringify(l.details)?.toLowerCase().includes(s)
        );
      });
    }
    return result;
  }, [logs, actionFilter, search, profiles]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / perPage));
  const paginated = filtered.slice((page - 1) * perPage, page * perPage);
  const uniqueActions = [...new Set(logs.map(l => l.action))];

  const exportCSV = () => {
    const headers = ["Thời gian", "Admin", "Hành động", "Loại", "Target ID", "Chi tiết", "IP"];
    const rows = filtered.map(l => {
      const admin = profiles.get(l.admin_id);
      return [
        formatDateTime(l.created_at), admin?.username || l.admin_id.slice(0, 8),
        actionLabels[l.action]?.label || l.action, l.target_type, l.target_id,
        JSON.stringify(l.details), l.ip_address,
      ];
    });
    const csv = [headers.join(","), ...rows.map(r => r.map(v => `"${v}"`).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `audit-log-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click(); URL.revokeObjectURL(url);
  };

  return (
    <AdminLayout>
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10"><ScrollText className="h-5 w-5 text-primary" /></div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Audit Log</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">Nhật ký mọi thao tác của Admin</p>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCSV} className="gap-2">
              <Download className="h-4 w-4" />Xuất CSV
            </Button>
            <Button variant="outline" size="sm" onClick={fetchData} disabled={loading} className="gap-2">
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Làm mới
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card><CardContent className="p-3 flex items-center gap-3">
            <ScrollText className="h-5 w-5 text-primary" />
            <div><p className="text-lg font-bold">{logs.length}</p><p className="text-[11px] text-muted-foreground">Tổng log</p></div>
          </CardContent></Card>
          <Card><CardContent className="p-3 flex items-center gap-3">
            <Clock className="h-5 w-5 text-amber-500" />
            <div><p className="text-lg font-bold">{logs.filter(l => { const d = new Date(l.created_at); const now = new Date(); return now.getTime() - d.getTime() < 86400000; }).length}</p><p className="text-[11px] text-muted-foreground">Hôm nay</p></div>
          </CardContent></Card>
          <Card><CardContent className="p-3 flex items-center gap-3">
            <User className="h-5 w-5 text-blue-500" />
            <div><p className="text-lg font-bold">{new Set(logs.map(l => l.admin_id)).size}</p><p className="text-[11px] text-muted-foreground">Admin hoạt động</p></div>
          </CardContent></Card>
          <Card><CardContent className="p-3 flex items-center gap-3">
            <Shield className="h-5 w-5 text-red-500" />
            <div><p className="text-lg font-bold">{logs.filter(l => ["ban_user", "delete_user", "block_ip"].includes(l.action)).length}</p><p className="text-[11px] text-muted-foreground">Hành động nhạy cảm</p></div>
          </CardContent></Card>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Tìm kiếm..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} className="pl-9" />
          </div>
          <Select value={actionFilter} onValueChange={v => { setActionFilter(v); setPage(1); }}>
            <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả hành động</SelectItem>
              {uniqueActions.map(a => (
                <SelectItem key={a} value={a}>{actionLabels[a]?.label || a}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={String(perPage)} onValueChange={v => { setPerPage(Number(v)); setPage(1); }}>
            <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {[25, 50, 100].map(n => <SelectItem key={n} value={String(n)}>{n} mục</SelectItem>)}
            </SelectContent>
          </Select>
        </div>

        {/* Mobile cards */}
        <div className="md:hidden space-y-2">
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Đang tải...</div>
          ) : paginated.length === 0 ? (
            <Card><CardContent className="py-8 text-center text-muted-foreground">Chưa có audit log nào</CardContent></Card>
          ) : paginated.map(l => {
            const admin = profiles.get(l.admin_id);
            const cfg = actionLabels[l.action] || { label: l.action, color: "bg-muted" };
            return (
              <Card key={l.id}>
                <CardContent className="p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-sm">{admin?.username || l.admin_id.slice(0, 8)}</span>
                    <Badge className={`${cfg.color} text-white border-0 text-[10px]`}>{cfg.label}</Badge>
                  </div>
                  {l.target_type && (
                    <p className="text-xs text-muted-foreground">
                      {l.target_type} {l.target_id && <span className="font-mono">{l.target_id.slice(0, 8)}</span>}
                    </p>
                  )}
                  <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                    <span>{formatDateTime(l.created_at)}</span>
                    {l.ip_address && <span className="font-mono">{l.ip_address}</span>}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Desktop table */}
        <Card className="hidden md:block">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[140px]">Thời gian</TableHead>
                    <TableHead>Admin</TableHead>
                    <TableHead>Hành động</TableHead>
                    <TableHead>Target</TableHead>
                    <TableHead>Chi tiết</TableHead>
                    <TableHead>IP</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-8">Đang tải...</TableCell></TableRow>
                  ) : paginated.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Chưa có audit log nào</TableCell></TableRow>
                  ) : paginated.map(l => {
                    const admin = profiles.get(l.admin_id);
                    const cfg = actionLabels[l.action] || { label: l.action, color: "bg-muted" };
                    return (
                      <TableRow key={l.id}>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(l.created_at)}</TableCell>
                        <TableCell className="font-medium text-sm">{admin?.username || l.admin_id.slice(0, 8)}</TableCell>
                        <TableCell>
                          <Badge className={`${cfg.color} text-white border-0 text-xs`}>{cfg.label}</Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {l.target_type && <span className="text-muted-foreground">{l.target_type}</span>}
                          {l.target_id && <span className="ml-1 font-mono text-[10px]">{l.target_id.slice(0, 8)}</span>}
                        </TableCell>
                        <TableCell className="text-xs max-w-[200px] truncate">
                          {l.details && Object.keys(l.details).length > 0 && (
                            <span className="text-muted-foreground">{JSON.stringify(l.details).slice(0, 80)}</span>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground font-mono">{l.ip_address}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between p-3 border-t">
                <span className="text-xs text-muted-foreground">
                  {(page - 1) * perPage + 1}-{Math.min(page * perPage, filtered.length)} / {filtered.length}
                </span>
                <div className="flex gap-1">
                  <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Trước</Button>
                  <Button size="sm" variant="outline" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Sau</Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}

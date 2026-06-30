import { useEffect, useState, useCallback, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import {
  Search, Ban, CheckCircle, Users, Eye, Trash2, Plus, Minus,
  Shield, ShieldOff, Globe, Calendar, Wallet, ArrowUpRight, ArrowDownRight,
  MoreHorizontal, Copy, RefreshCw, UserX, Mail, Phone, Link2, Hash,
  AlertTriangle, DollarSign, TrendingUp, Activity, Clock, FileText, Save,
  ChevronLeft, ChevronRight, Monitor, Wifi, Key, Lock, UserCheck, Settings,
  Download, RotateCcw, ArrowUpDown, Filter, X, CreditCard, ShoppingCart
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import SweetAlert from "@/components/SweetAlert";

const formatVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);
const formatDate = (d: string) =>
  new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const PAGE_SIZES = [10, 25, 50, 100];

type SortField = "created_at" | "balance" | "username";
type SortDir = "asc" | "desc";

export default function AdminUsers() {
  const { toast } = useToast();
  const { session } = useAuth();
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });
  const showAlert = (type: "success" | "error" | "warning", title: string, description: string) => setSweetAlert({ open: true, type, title, description });
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [twoFaMap, setTwoFaMap] = useState<Record<string, boolean>>({});
  const [rolesMap, setRolesMap] = useState<Record<string, string[]>>({});

  // Filters
  const [searchUsername, setSearchUsername] = useState("");
  const [searchEmail, setSearchEmail] = useState("");
  const [searchFullName, setSearchFullName] = useState("");
  const [searchPhone, setSearchPhone] = useState("");
  const [searchId, setSearchId] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showFilters, setShowFilters] = useState(false);

  // Sorting
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Date filter
  const [dateFilter, setDateFilter] = useState("all");

  // Stats
  const [adminCount, setAdminCount] = useState(0);

  // Detail dialog - CMSNT-style 4 tabs
  const [detailUser, setDetailUser] = useState<any | null>(null);
  const [detailTab, setDetailTab] = useState("basic");
  const [detailData, setDetailData] = useState<any>(null);
  const [userTransactions, setUserTransactions] = useState<any[]>([]);
  const [userOrders, setUserOrders] = useState<any[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [editingProfile, setEditingProfile] = useState<any>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Adjust balance
  const [balanceDialog, setBalanceDialog] = useState(false);
  const [balanceUser, setBalanceUser] = useState<any | null>(null);
  const [balanceAmount, setBalanceAmount] = useState("");
  const [balanceType, setBalanceType] = useState<"deposit" | "deduct">("deposit");
  const [balanceDesc, setBalanceDesc] = useState("");
  const [adjusting, setAdjusting] = useState(false);

  // Delete user
  const [deleteUser, setDeleteUser] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Block IP
  const [blockIpDialog, setBlockIpDialog] = useState(false);
  const [blockIpAddress, setBlockIpAddress] = useState("");
  const [blockIpReason, setBlockIpReason] = useState("");
  const [blockIpUserId, setBlockIpUserId] = useState("");
  const [blockedIps, setBlockedIps] = useState<any[]>([]);

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = () => {
    fetchUsers();
    fetchBlockedIps();
    fetch2faStatus();
    fetchRoles();
    fetchAdminCount();
  };

  const fetch2faStatus = async () => {
    const { data } = await supabase.from("user_2fa").select("user_id, is_enabled");
    if (data) {
      const map: Record<string, boolean> = {};
      data.forEach((t: any) => { if (t.is_enabled) map[t.user_id] = true; });
      setTwoFaMap(map);
    }
  };

  const fetchRoles = async () => {
    const { data } = await supabase.from("user_roles").select("user_id, role");
    if (data) {
      const map: Record<string, string[]> = {};
      data.forEach((r: any) => {
        if (!map[r.user_id]) map[r.user_id] = [];
        map[r.user_id].push(r.role);
      });
      setRolesMap(map);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    setUsers(data || []);
    setLoading(false);
  };

  const fetchBlockedIps = async () => {
    const { data } = await supabase.from("blocked_ips" as any).select("*").order("created_at", { ascending: false });
    setBlockedIps(data || []);
  };

  const fetchAdminCount = async () => {
    try {
      const result = await invokeAdminUsers({ action: "get_stats" });
      setAdminCount(result.admin_count || 0);
    } catch {}
  };

  const invokeAdminUsers = async (body: any) => {
    const res = await fetch(
      `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/admin-users`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` },
        body: JSON.stringify(body),
      }
    );
    return res.json();
  };

  // Filter + Sort + Paginate
  const filtered = useMemo(() => {
    let result = users.filter((u) => {
      if (searchUsername && !(u.username || "").toLowerCase().includes(searchUsername.toLowerCase())) return false;
      if (searchFullName && !(u.full_name || "").toLowerCase().includes(searchFullName.toLowerCase())) return false;
      if (searchPhone && !(u.phone || "").includes(searchPhone)) return false;
      if (searchId && !u.user_id.toLowerCase().includes(searchId.toLowerCase())) return false;
      if (statusFilter === "banned" && !u.is_banned) return false;
      if (statusFilter === "active" && u.is_banned) return false;
      if (roleFilter !== "all") {
        const userRoles = rolesMap[u.user_id] || [];
        if (roleFilter === "user" && userRoles.length > 0) return false;
        if (roleFilter !== "user" && !userRoles.includes(roleFilter)) return false;
      }
      if (dateFilter !== "all") {
        const created = new Date(u.created_at);
        const now = new Date();
        if (dateFilter === "today") {
          if (created.toDateString() !== now.toDateString()) return false;
        } else if (dateFilter === "week") {
          const weekAgo = new Date(now.getTime() - 7 * 86400000);
          if (created < weekAgo) return false;
        } else if (dateFilter === "month") {
          const monthAgo = new Date(now.getTime() - 30 * 86400000);
          if (created < monthAgo) return false;
        }
      }
      return true;
    });

    // Sort
    result.sort((a, b) => {
      let valA: any, valB: any;
      if (sortField === "balance") { valA = Number(a.balance); valB = Number(b.balance); }
      else if (sortField === "username") { valA = (a.username || "").toLowerCase(); valB = (b.username || "").toLowerCase(); }
      else { valA = new Date(a.created_at).getTime(); valB = new Date(b.created_at).getTime(); }
      if (valA < valB) return sortDir === "asc" ? -1 : 1;
      if (valA > valB) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

    return result;
  }, [users, searchUsername, searchFullName, searchPhone, searchId, statusFilter, roleFilter, dateFilter, sortField, sortDir, rolesMap]);

  const totalPages = Math.ceil(filtered.length / pageSize);
  const paginated = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => { setCurrentPage(1); }, [searchUsername, searchFullName, searchPhone, searchId, statusFilter, roleFilter, dateFilter, pageSize]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir(d => d === "asc" ? "desc" : "asc");
    else { setSortField(field); setSortDir("desc"); }
  };

  const clearFilters = () => {
    setSearchUsername(""); setSearchFullName(""); setSearchPhone(""); setSearchId(""); setSearchEmail("");
    setStatusFilter("all"); setRoleFilter("all"); setDateFilter("all");
  };
  const hasFilters = searchUsername || searchFullName || searchPhone || searchId || searchEmail || statusFilter !== "all" || roleFilter !== "all" || dateFilter !== "all";

  // Open detail with CMSNT-style data
  const openUserDetail = async (u: any) => {
    setDetailUser(u);
    setDetailTab("basic");
    setLoadingDetail(true);
    setEditingProfile({ ...u });
    try {
      const [detailRes, txRes, orderRes] = await Promise.all([
        invokeAdminUsers({ action: "get_user_detail", user_id: u.user_id }),
        supabase.from("transactions").select("*").eq("user_id", u.user_id).order("created_at", { ascending: false }).limit(50),
        supabase.from("orders").select("*, services(name)").eq("user_id", u.user_id).order("created_at", { ascending: false }).limit(50),
      ]);
      setDetailData(detailRes);
      setUserTransactions(txRes.data || []);
      setUserOrders(orderRes.data || []);
    } catch {}
    setLoadingDetail(false);
  };

  const saveProfile = async () => {
    if (!editingProfile || !detailUser) return;
    setSavingProfile(true);
    const { error } = await supabase.from("profiles").update({
      username: editingProfile.username,
      full_name: editingProfile.full_name,
      phone: editingProfile.phone,
      facebook_url: editingProfile.facebook_url,
      deposit_content: editingProfile.deposit_content,
    }).eq("user_id", detailUser.user_id);
    if (error) showAlert("error", "Lỗi", error.message);
    else { showAlert("success", "Đã lưu", "Thông tin đã được cập nhật"); fetchUsers(); }
    setSavingProfile(false);
  };

  const handleUpdateRole = async (userId: string, newRole: string) => {
    const result = await invokeAdminUsers({ action: "update_role", user_id: userId, role: newRole });
    if (result.success) {
      showAlert("success", "Đã cập nhật", `Vai trò đã được thay đổi thành ${newRole}`);
      fetchRoles();
    } else showAlert("error", "Lỗi", result.error);
  };

  const handleResetApiKey = async (userId: string) => {
    const result = await invokeAdminUsers({ action: "reset_api_key", user_id: userId });
    if (result.success) {
      showAlert("success", "Đã tạo API Key mới", result.api_key);
      fetchUsers();
      if (detailUser?.user_id === userId) openUserDetail({ ...detailUser, api_key: result.api_key });
    } else showAlert("error", "Lỗi", result.error);
  };

  const toggleBan = async (userId: string, currentBan: boolean) => {
    const { error } = await supabase.from("profiles").update({ is_banned: !currentBan }).eq("user_id", userId);
    if (error) showAlert("error", "Lỗi", error.message);
    else { showAlert("success", currentBan ? "Đã mở khóa" : "Đã khóa", currentBan ? "Tài khoản đã mở khóa" : "Tài khoản đã bị khóa"); fetchUsers(); }
  };

  const openBalanceDialog = (u: any, type: "deposit" | "deduct") => {
    setBalanceUser(u); setBalanceType(type); setBalanceAmount(""); setBalanceDesc(""); setBalanceDialog(true);
  };

  const handleAdjustBalance = async () => {
    if (!balanceUser) return;
    const num = parseFloat(balanceAmount);
    if (isNaN(num) || num <= 0) { toast({ title: "Số tiền không hợp lệ", variant: "destructive" }); return; }
    setAdjusting(true);
    const result = await invokeAdminUsers({
      action: "adjust_balance", user_id: balanceUser.user_id,
      amount: balanceType === "deposit" ? num : -num, description: balanceDesc || undefined,
    });
    if (result.success) {
      showAlert("success", balanceType === "deposit" ? "Đã nạp tiền" : "Đã trừ tiền", `Số dư mới: ${formatVND(result.balance_after)}`);
      setBalanceDialog(false); fetchUsers();
      if (detailUser?.user_id === balanceUser.user_id) openUserDetail(balanceUser);
    } else showAlert("error", "Lỗi", result.error);
    setAdjusting(false);
  };

  const handleDeleteUser = async () => {
    if (!deleteUser) return;
    setDeleting(true);
    const result = await invokeAdminUsers({ action: "delete_user", user_id: deleteUser.user_id });
    if (result.success) {
      showAlert("success", "Đã xóa", `${deleteUser.username} đã bị xóa`);
      setDeleteUser(null); setDetailUser(null); fetchUsers();
    } else showAlert("error", "Lỗi", result.error);
    setDeleting(false);
  };

  const handleBlockIp = async () => {
    if (!blockIpAddress.trim()) return;
    const result = await invokeAdminUsers({ action: "block_ip", ip_address: blockIpAddress.trim(), reason: blockIpReason, user_id: blockIpUserId || undefined });
    if (result.success) { showAlert("success", "Đã chặn IP", blockIpAddress); setBlockIpDialog(false); setBlockIpAddress(""); setBlockIpReason(""); fetchBlockedIps(); }
    else showAlert("error", "Lỗi", result.error);
  };

  const handleUnblockIp = async (ip: string) => {
    const result = await invokeAdminUsers({ action: "unblock_ip", ip_address: ip });
    if (result.success) { showAlert("success", "Đã bỏ chặn", "IP đã được gỡ"); fetchBlockedIps(); }
  };

  const copyToClipboard = (text: string) => { navigator.clipboard.writeText(text); toast({ title: "Đã copy" }); };

  const getUserRole = (userId: string) => {
    const roles = rolesMap[userId] || [];
    if (roles.includes("admin")) return "admin";
    if (roles.includes("manager")) return "manager";
    if (roles.includes("staff")) return "staff";
    return "user";
  };

  const getRoleBadge = (userId: string) => {
    const role = getUserRole(userId);
    switch (role) {
      case "admin": return <Badge className="bg-red-500/10 text-red-500 border-red-500/30 text-[10px]">Admin</Badge>;
      case "manager": return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/30 text-[10px]">Manager</Badge>;
      case "staff": return <Badge className="bg-purple-500/10 text-purple-500 border-purple-500/30 text-[10px]">Staff</Badge>;
      default: return <Badge variant="outline" className="text-[10px]">User</Badge>;
    }
  };

  const stats = {
    total: users.length,
    totalBalance: users.reduce((s, u) => s + Number(u.balance), 0),
    admins: adminCount,
    banned: users.filter(u => u.is_banned).length,
  };

  return (
    <AdminLayout>
      <SweetAlert open={sweetAlert.open} type={sweetAlert.type} title={sweetAlert.title} description={sweetAlert.description} onClose={() => setSweetAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Quản lý người dùng</h1>
              <p className="text-xs text-muted-foreground">{stats.total} thành viên · {blockedIps.length} IP bị chặn</p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={() => { setBlockIpAddress(""); setBlockIpReason(""); setBlockIpUserId(""); setBlockIpDialog(true); }}>
              <Shield className="h-3.5 w-3.5 mr-1" />Chặn IP
            </Button>
            <Button variant="outline" size="sm" onClick={fetchAll} disabled={loading}>
              <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? "animate-spin" : ""}`} />Làm mới
            </Button>
          </div>
        </div>

        {/* Stats Cards - CMSNT style */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { label: "TỔNG THÀNH VIÊN", value: stats.total, icon: Users, color: "text-primary bg-primary/10" },
            { label: "SỐ DƯ CÒN LẠI", value: formatVND(stats.totalBalance), icon: Wallet, color: "text-emerald-500 bg-emerald-500/10", isString: true },
            { label: "ADMIN", value: stats.admins, icon: UserCheck, color: "text-amber-500 bg-amber-500/10" },
            { label: "BỊ KHÓA", value: stats.banned, icon: Ban, color: "text-destructive bg-destructive/10" },
          ].map((card, i) => (
            <Card key={i}>
              <CardContent className="p-4 flex items-center gap-3">
                <div className={`p-3 rounded-xl ${card.color}`}>
                  <card.icon className="h-5 w-5" />
                </div>
                <div>
                  <p className={`${card.isString ? "text-base" : "text-2xl"} font-bold`}>{card.value}</p>
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">{card.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs defaultValue="users">
          <TabsList className="grid w-full grid-cols-2 sm:w-auto sm:inline-flex">
            <TabsTrigger value="users" className="gap-1.5"><Users className="h-3.5 w-3.5" />Thành viên<Badge variant="secondary" className="h-5 text-[10px]">{stats.total}</Badge></TabsTrigger>
            <TabsTrigger value="blocked_ips" className="gap-1.5"><Shield className="h-3.5 w-3.5" />IP bị chặn<Badge variant="secondary" className="h-5 text-[10px]">{blockedIps.length}</Badge></TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="space-y-3 mt-4">
            {/* Advanced Filters - CMSNT style */}
            <Card>
              <CardContent className="p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <button className="flex items-center gap-2 text-sm font-medium" onClick={() => setShowFilters(!showFilters)}>
                    <Filter className="h-4 w-4" />Bộ lọc nâng cao
                    {hasFilters && <Badge variant="destructive" className="h-4 text-[9px] px-1.5">{[searchUsername, searchFullName, searchPhone, searchId, statusFilter !== "all", roleFilter !== "all", dateFilter !== "all"].filter(Boolean).length}</Badge>}
                  </button>
                  <div className="flex items-center gap-2">
                    {hasFilters && <Button variant="ghost" size="sm" className="h-7 text-xs text-destructive" onClick={clearFilters}><X className="h-3 w-3 mr-1" />Xóa lọc</Button>}
                    <Badge variant="outline" className="text-xs">{filtered.length} kết quả</Badge>
                  </div>
                </div>

                {/* Quick search always visible */}
                <div className="flex flex-wrap gap-2">
                  <div className="relative flex-1 min-w-[180px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input placeholder="Username" value={searchUsername} onChange={e => setSearchUsername(e.target.value)} className="pl-9 h-8 text-xs" />
                  </div>
                  <div className="relative flex-1 min-w-[180px]">
                    <Input placeholder="Họ tên" value={searchFullName} onChange={e => setSearchFullName(e.target.value)} className="h-8 text-xs" />
                  </div>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue placeholder="Trạng thái" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả</SelectItem>
                      <SelectItem value="active">Hoạt động</SelectItem>
                      <SelectItem value="banned">Bị khóa</SelectItem>
                    </SelectContent>
                  </Select>
                  <Select value={roleFilter} onValueChange={setRoleFilter}>
                    <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue placeholder="Vai trò" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả</SelectItem>
                      <SelectItem value="user">User</SelectItem>
                      <SelectItem value="staff">Staff</SelectItem>
                      <SelectItem value="manager">Manager</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Extended filters */}
                {showFilters && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t">
                    <Input placeholder="ID Khách hàng" value={searchId} onChange={e => setSearchId(e.target.value)} className="h-8 text-xs flex-1 min-w-[150px]" />
                    <Input placeholder="Số điện thoại" value={searchPhone} onChange={e => setSearchPhone(e.target.value)} className="h-8 text-xs flex-1 min-w-[150px]" />
                    <Select value={sortField + "_" + sortDir} onValueChange={v => { const [f, d] = v.split("_"); setSortField(f as SortField); setSortDir(d as SortDir); }}>
                      <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue placeholder="Sắp xếp" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="created_at_desc">Mới nhất</SelectItem>
                        <SelectItem value="created_at_asc">Cũ nhất</SelectItem>
                        <SelectItem value="balance_desc">Số dư cao → thấp</SelectItem>
                        <SelectItem value="balance_asc">Số dư thấp → cao</SelectItem>
                        <SelectItem value="username_asc">Username A-Z</SelectItem>
                        <SelectItem value="username_desc">Username Z-A</SelectItem>
                      </SelectContent>
                    </Select>
                    <Select value={dateFilter} onValueChange={setDateFilter}>
                      <SelectTrigger className="w-[130px] h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Tất cả</SelectItem>
                        <SelectItem value="today">Hôm nay</SelectItem>
                        <SelectItem value="week">7 ngày</SelectItem>
                        <SelectItem value="month">30 ngày</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Pagination top */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Hiển thị:</span>
                <Select value={String(pageSize)} onValueChange={v => setPageSize(Number(v))}>
                  <SelectTrigger className="w-[70px] h-7 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{PAGE_SIZES.map(s => <SelectItem key={s} value={String(s)}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              {totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="h-7 w-7" disabled={currentPage <= 1} onClick={() => setCurrentPage(p => p - 1)}><ChevronLeft className="h-3.5 w-3.5" /></Button>
                  <span className="text-xs px-2">{currentPage} / {totalPages}</span>
                  <Button variant="outline" size="icon" className="h-7 w-7" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(p => p + 1)}><ChevronRight className="h-3.5 w-3.5" /></Button>
                </div>
              )}
            </div>

            {/* Mobile card view */}
            <div className="space-y-2 md:hidden">
              {loading ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />) :
              paginated.length === 0 ? <p className="text-center text-muted-foreground py-8">Không tìm thấy</p> :
              paginated.map((u) => (
                <Card key={u.id} className={`${u.is_banned ? "border-destructive/30 bg-destructive/5" : ""}`}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="min-w-0 flex-1" onClick={() => openUserDetail(u)}>
                        <div className="flex items-center gap-1.5">
                          <p className="font-medium text-sm truncate cursor-pointer hover:text-primary">{u.username || "—"}</p>
                          {getRoleBadge(u.user_id)}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">{u.full_name || "—"}</p>
                      </div>
                      {u.is_banned ? <Badge variant="destructive" className="text-[10px]">Khóa</Badge> : <Badge variant="default" className="text-[10px]">OK</Badge>}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-primary">{formatVND(u.balance)}</span>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openUserDetail(u)}><Eye className="h-3.5 w-3.5" /></Button>
                        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openBalanceDialog(u, "deposit")}><Plus className="h-3.5 w-3.5 text-emerald-500" /></Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="h-3.5 w-3.5" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openBalanceDialog(u, "deduct")}><Minus className="h-4 w-4 mr-2 text-destructive" />Trừ tiền</DropdownMenuItem>
                            <DropdownMenuItem onClick={() => toggleBan(u.user_id, u.is_banned)}>{u.is_banned ? <><ShieldOff className="h-4 w-4 mr-2" />Mở khóa</> : <><Ban className="h-4 w-4 mr-2 text-destructive" />Khóa TK</>}</DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-destructive" onClick={() => setDeleteUser(u)}><Trash2 className="h-4 w-4 mr-2" />Xóa vĩnh viễn</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {/* Desktop table */}
            <Card className="hidden md:block">
              <CardContent className="p-0">
                <ScrollArea className="w-full">
                  <div className="min-w-[900px]">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/30">
                          <TableHead className="w-[180px]">
                            <button className="flex items-center gap-1 hover:text-foreground" onClick={() => toggleSort("username")}>
                              Username <ArrowUpDown className="h-3 w-3" />
                            </button>
                          </TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead className="text-right">
                            <button className="flex items-center gap-1 ml-auto hover:text-foreground" onClick={() => toggleSort("balance")}>
                              Số dư <ArrowUpDown className="h-3 w-3" />
                            </button>
                          </TableHead>
                          <TableHead className="text-center">Vai trò</TableHead>
                          <TableHead className="text-center">Trạng thái</TableHead>
                          <TableHead>
                            <button className="flex items-center gap-1 hover:text-foreground" onClick={() => toggleSort("created_at")}>
                              Ngày tạo <ArrowUpDown className="h-3 w-3" />
                            </button>
                          </TableHead>
                          <TableHead className="text-right">Thao tác</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {loading ? Array.from({ length: 5 }).map((_, i) => (
                          <TableRow key={i}>{Array.from({ length: 7 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>
                        )) : paginated.length === 0 ? (
                          <TableRow><TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                            <Users className="h-8 w-8 mx-auto mb-2 opacity-30" />Không tìm thấy
                          </TableCell></TableRow>
                        ) : paginated.map((u) => (
                          <TableRow key={u.id} className={`hover:bg-muted/30 ${u.is_banned ? "bg-destructive/5" : ""}`}>
                            <TableCell>
                              <button className="font-medium text-sm hover:text-primary cursor-pointer" onClick={() => openUserDetail(u)}>
                                {u.username || "—"}
                              </button>
                              <p className="text-[10px] text-muted-foreground truncate max-w-[150px]">{u.full_name || ""}</p>
                            </TableCell>
                            <TableCell className="text-xs text-muted-foreground max-w-[180px] truncate">{u.phone || "—"}</TableCell>
                            <TableCell className="text-right font-semibold text-sm">{formatVND(u.balance)}</TableCell>
                            <TableCell className="text-center">{getRoleBadge(u.user_id)}</TableCell>
                            <TableCell className="text-center">
                              <div className="flex items-center justify-center gap-1 flex-wrap">
                                {u.is_banned ? <Badge variant="destructive" className="text-[10px]">Khóa</Badge> : <Badge variant="default" className="text-[10px]">Hoạt động</Badge>}
                                {twoFaMap[u.user_id] && <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/30">2FA</Badge>}
                              </div>
                            </TableCell>
                            <TableCell className="text-xs whitespace-nowrap">{formatDate(u.created_at)}</TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center gap-1 justify-end">
                                <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => openUserDetail(u)}>
                                  <Eye className="h-3 w-3 mr-1" />Chi tiết
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openBalanceDialog(u, "deposit")}><Plus className="h-3.5 w-3.5 text-emerald-500" /></Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openBalanceDialog(u, "deduct")}><Minus className="h-3.5 w-3.5 text-destructive" /></Button>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-7 w-7"><MoreHorizontal className="h-3.5 w-3.5" /></Button></DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => toggleBan(u.user_id, u.is_banned)}>
                                      {u.is_banned ? <><ShieldOff className="h-4 w-4 mr-2" />Mở khóa</> : <><Ban className="h-4 w-4 mr-2 text-destructive" />Khóa TK</>}
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => copyToClipboard(u.user_id)}><Copy className="h-4 w-4 mr-2" />Copy ID</DropdownMenuItem>
                                    {u.api_key && <DropdownMenuItem onClick={() => copyToClipboard(u.api_key)}><Hash className="h-4 w-4 mr-2" />Copy API Key</DropdownMenuItem>}
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem className="text-destructive" onClick={() => setDeleteUser(u)}><Trash2 className="h-4 w-4 mr-2" />Xóa vĩnh viễn</DropdownMenuItem>
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Pagination bottom */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-1">
                <Button variant="outline" size="sm" className="h-8" disabled={currentPage <= 1} onClick={() => setCurrentPage(1)}>Đầu</Button>
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={currentPage <= 1} onClick={() => setCurrentPage(p => p - 1)}><ChevronLeft className="h-3.5 w-3.5" /></Button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let page: number;
                  if (totalPages <= 5) page = i + 1;
                  else if (currentPage <= 3) page = i + 1;
                  else if (currentPage >= totalPages - 2) page = totalPages - 4 + i;
                  else page = currentPage - 2 + i;
                  return (
                    <Button key={page} variant={page === currentPage ? "default" : "outline"} size="icon" className="h-8 w-8 text-xs" onClick={() => setCurrentPage(page)}>
                      {page}
                    </Button>
                  );
                })}
                <Button variant="outline" size="icon" className="h-8 w-8" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(p => p + 1)}><ChevronRight className="h-3.5 w-3.5" /></Button>
                <Button variant="outline" size="sm" className="h-8" disabled={currentPage >= totalPages} onClick={() => setCurrentPage(totalPages)}>Cuối</Button>
              </div>
            )}
          </TabsContent>

          {/* Blocked IPs Tab */}
          <TabsContent value="blocked_ips" className="space-y-3 mt-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{blockedIps.length} địa chỉ IP bị chặn</p>
              <Button size="sm" onClick={() => { setBlockIpAddress(""); setBlockIpReason(""); setBlockIpUserId(""); setBlockIpDialog(true); }}><Plus className="h-3.5 w-3.5 mr-1" />Thêm IP</Button>
            </div>
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/30">
                      <TableHead>Địa chỉ IP</TableHead>
                      <TableHead>Lý do</TableHead>
                      <TableHead>Liên kết user</TableHead>
                      <TableHead>Ngày chặn</TableHead>
                      <TableHead className="text-right">Hành động</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {blockedIps.length === 0 ? (
                      <TableRow><TableCell colSpan={5} className="text-center py-8 text-muted-foreground"><Shield className="h-8 w-8 mx-auto mb-2 opacity-30" />Chưa có IP nào bị chặn</TableCell></TableRow>
                    ) : blockedIps.map((ip: any) => {
                      const linkedUser = users.find(u => u.user_id === ip.user_id);
                      return (
                        <TableRow key={ip.id}>
                          <TableCell className="font-mono text-sm font-medium">{ip.ip_address}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{ip.reason || "—"}</TableCell>
                          <TableCell className="text-xs">{linkedUser?.username || (ip.user_id ? ip.user_id.slice(0, 8) : "—")}</TableCell>
                          <TableCell className="text-xs whitespace-nowrap">{formatDate(ip.created_at)}</TableCell>
                          <TableCell className="text-right">
                            <Button variant="ghost" size="sm" className="h-7 text-destructive" onClick={() => handleUnblockIp(ip.ip_address)}><ShieldOff className="h-3.5 w-3.5 mr-1" />Bỏ chặn</Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* ========== USER DETAIL DIALOG - CMSNT STYLE 4 TABS ========== */}
      <Dialog open={!!detailUser} onOpenChange={(open) => !open && setDetailUser(null)}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-3xl max-h-[90vh] overflow-hidden flex flex-col p-0">
          {detailUser && (
            <>
              {/* Header card with avatar & financial summary */}
              <div className="p-5 border-b space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center text-xl font-bold text-primary">
                      {(detailUser.username || "U").substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold">{detailUser.username || "N/A"}</h2>
                        {!detailUser.is_banned ? <Badge className="bg-emerald-500 text-white text-[10px]">Hoạt động</Badge> : <Badge variant="destructive" className="text-[10px]">Bị khóa</Badge>}
                        {getRoleBadge(detailUser.user_id)}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                        <span className="flex items-center gap-1"><Hash className="h-3 w-3" />ID: {detailUser.user_id.slice(0, 8)}</span>
                        <span className="flex items-center gap-1"><Calendar className="h-3 w-3" />Tham gia: {formatDate(detailUser.created_at)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <Button size="sm" className="h-8 text-xs bg-emerald-500 hover:bg-emerald-600" onClick={() => openBalanceDialog(detailUser, "deposit")}><Plus className="h-3 w-3 mr-1" />Cộng tiền</Button>
                    <Button size="sm" variant="destructive" className="h-8 text-xs" onClick={() => openBalanceDialog(detailUser, "deduct")}><Minus className="h-3 w-3 mr-1" />Trừ tiền</Button>
                  </div>
                </div>

                {/* Financial summary - CMSNT style */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: "Ví chính", value: formatVND(detailUser.balance), icon: Wallet, color: "text-primary" },
                    { label: "Tổng tiền nạp", value: loadingDetail ? "..." : formatVND(detailData?.total_deposit || 0), icon: CreditCard, color: "text-emerald-500" },
                    { label: "Đã sử dụng", value: loadingDetail ? "..." : formatVND(detailData?.total_spent || 0), icon: ShoppingCart, color: "text-amber-500" },
                    { label: "Tổng điểm", value: detailUser.total_points?.toLocaleString() || "0", icon: TrendingUp, color: "text-purple-500" },
                  ].map((item, i) => (
                    <div key={i} className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30">
                      <item.icon className={`h-4 w-4 ${item.color} shrink-0`} />
                      <div className="min-w-0">
                        <p className="text-[10px] text-muted-foreground">{item.label}</p>
                        <p className={`text-sm font-bold ${item.color} truncate`}>{item.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 4 Tabs - CMSNT style */}
              <div className="flex-1 overflow-y-auto">
                <Tabs value={detailTab} onValueChange={setDetailTab} className="h-full">
                  <div className="px-5 pt-3 border-b">
                    <TabsList className="grid w-full grid-cols-4 h-9">
                      <TabsTrigger value="basic" className="text-xs gap-1"><Users className="h-3 w-3" />Thông tin</TabsTrigger>
                      <TabsTrigger value="security" className="text-xs gap-1"><Lock className="h-3 w-3" />Bảo mật</TabsTrigger>
                      <TabsTrigger value="permissions" className="text-xs gap-1"><Shield className="h-3 w-3" />Quyền hạn</TabsTrigger>
                      <TabsTrigger value="system" className="text-xs gap-1"><Monitor className="h-3 w-3" />Hệ thống</TabsTrigger>
                    </TabsList>
                  </div>

                  {/* Tab 1: Thông tin cơ bản */}
                  <TabsContent value="basic" className="p-5 space-y-4 mt-0">
                    {loadingDetail ? <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : editingProfile && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Username <span className="text-destructive">*</span></Label>
                            <div className="relative">
                              <Users className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                              <Input value={editingProfile.username || ""} onChange={e => setEditingProfile({ ...editingProfile, username: e.target.value })} className="pl-9 h-9 text-sm" />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Email <span className="text-destructive">*</span></Label>
                            <div className="relative">
                              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                              <Input value={detailData?.email || "N/A"} disabled className="pl-9 h-9 text-sm bg-muted/50" />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Số điện thoại</Label>
                            <div className="relative">
                              <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                              <Input value={editingProfile.phone || ""} onChange={e => setEditingProfile({ ...editingProfile, phone: e.target.value })} className="pl-9 h-9 text-sm" />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Họ tên</Label>
                            <Input value={editingProfile.full_name || ""} onChange={e => setEditingProfile({ ...editingProfile, full_name: e.target.value })} className="h-9 text-sm" />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Facebook URL</Label>
                            <div className="relative">
                              <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                              <Input value={editingProfile.facebook_url || ""} onChange={e => setEditingProfile({ ...editingProfile, facebook_url: e.target.value })} className="pl-9 h-9 text-sm" />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Nội dung CK</Label>
                            <div className="relative">
                              <FileText className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                              <Input value={editingProfile.deposit_content || ""} onChange={e => setEditingProfile({ ...editingProfile, deposit_content: e.target.value })} className="pl-9 h-9 text-sm" placeholder="Nội dung chuyển khoản" />
                            </div>
                          </div>
                        </div>

                        {/* Transactions & Orders quick view */}
                        <Separator />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <h4 className="text-xs font-semibold mb-2 flex items-center gap-1"><Wallet className="h-3 w-3" />Giao dịch gần đây</h4>
                            <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                              {userTransactions.slice(0, 5).map(tx => (
                                <div key={tx.id} className="flex items-center justify-between p-2 rounded-md border bg-card text-xs">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {(tx.type === "deposit" || tx.type === "admin_deposit" || tx.type === "refund") ?
                                      <ArrowUpRight className="h-3 w-3 text-emerald-500 shrink-0" /> :
                                      <ArrowDownRight className="h-3 w-3 text-destructive shrink-0" />
                                    }
                                    <span className="truncate">{tx.description || tx.type}</span>
                                  </div>
                                  <span className={`font-semibold shrink-0 ml-2 ${(tx.type === "deposit" || tx.type === "admin_deposit" || tx.type === "refund") ? "text-emerald-500" : "text-destructive"}`}>
                                    {(tx.type === "deposit" || tx.type === "admin_deposit" || tx.type === "refund") ? "+" : "-"}{formatVND(tx.amount)}
                                  </span>
                                </div>
                              ))}
                              {userTransactions.length === 0 && <p className="text-xs text-muted-foreground text-center py-3">Chưa có</p>}
                            </div>
                          </div>
                          <div>
                            <h4 className="text-xs font-semibold mb-2 flex items-center gap-1"><Activity className="h-3 w-3" />Đơn hàng gần đây</h4>
                            <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
                              {userOrders.slice(0, 5).map(o => (
                                <div key={o.id} className="flex items-center justify-between p-2 rounded-md border bg-card text-xs">
                                  <span className="truncate max-w-[150px]">{o.services?.name || "N/A"}</span>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <Badge variant={o.status === "completed" ? "default" : o.status === "cancelled" ? "destructive" : "secondary"} className="text-[9px]">{o.status}</Badge>
                                    <span className="font-semibold">{formatVND(o.charge)}</span>
                                  </div>
                                </div>
                              ))}
                              {userOrders.length === 0 && <p className="text-xs text-muted-foreground text-center py-3">Chưa có</p>}
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </TabsContent>

                  {/* Tab 2: Bảo mật */}
                  <TabsContent value="security" className="p-5 space-y-4 mt-0">
                    {loadingDetail ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">API Key <span className="text-destructive">*</span></Label>
                            <div className="flex gap-2">
                              <div className="relative flex-1">
                                <Key className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                                <Input value={detailUser.api_key || ""} disabled className="pl-9 h-9 text-sm font-mono bg-muted/50" type="password" />
                              </div>
                              <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={() => copyToClipboard(detailUser.api_key || "")}><Copy className="h-3.5 w-3.5" /></Button>
                            </div>
                            <p className="text-[10px] text-amber-500 flex items-center gap-1"><AlertTriangle className="h-3 w-3" />Bảo mật: kẻ xấu có thể mua hàng qua API KEY</p>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">User ID</Label>
                            <div className="flex gap-2">
                              <Input value={detailUser.user_id} disabled className="h-9 text-sm font-mono bg-muted/50" type="password" />
                              <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={() => copyToClipboard(detailUser.user_id)}><Copy className="h-3.5 w-3.5" /></Button>
                            </div>
                            <p className="text-[10px] text-amber-500 flex items-center gap-1"><AlertTriangle className="h-3 w-3" />Bảo mật: có thể dùng để đăng nhập bằng Token</p>
                          </div>
                        </div>

                        <Separator />

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Reset API Key</Label>
                            <Button variant="outline" className="w-full h-9 text-xs" onClick={() => handleResetApiKey(detailUser.user_id)}>
                              <RotateCcw className="h-3.5 w-3.5 mr-1" />Tạo API Key mới
                            </Button>
                            <p className="text-[10px] text-muted-foreground">API Key cũ sẽ ngừng hoạt động ngay lập tức</p>
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Xác minh 2FA</Label>
                            <div className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30">
                              <Shield className={`h-4 w-4 ${detailData?.two_fa_enabled ? "text-emerald-500" : "text-muted-foreground"}`} />
                              <span className="text-sm font-medium">{detailData?.two_fa_enabled ? "Đã bật" : "Chưa bật"}</span>
                              {detailData?.two_fa_enabled && <Badge className="bg-emerald-500/10 text-emerald-500 text-[10px] ml-auto">Active</Badge>}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Telegram Chat ID</Label>
                            <Input value={detailUser.telegram_chat_id || "Chưa liên kết"} disabled className="h-9 text-sm bg-muted/50" />
                          </div>
                          <div className="space-y-1.5">
                            <Label className="text-xs font-medium">Telegram OTP</Label>
                            <div className="flex items-center gap-2 p-2.5 rounded-lg border bg-muted/30">
                              <span className="text-sm">{detailUser.telegram_otp ? "Bật" : "Tắt"}</span>
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </TabsContent>

                  {/* Tab 3: Quyền hạn */}
                  <TabsContent value="permissions" className="p-5 space-y-4 mt-0">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Admin Role <span className="text-destructive">*</span></Label>
                        <Select value={getUserRole(detailUser.user_id)} onValueChange={v => handleUpdateRole(detailUser.user_id, v)}>
                          <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="user">User (Khách hàng)</SelectItem>
                            <SelectItem value="staff">Staff (Nhân viên)</SelectItem>
                            <SelectItem value="manager">Manager (Quản lý)</SelectItem>
                            <SelectItem value="admin">Administrator (Admin Root)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs font-medium">Trạng thái tài khoản</Label>
                        <Select value={detailUser.is_banned ? "banned" : "active"} onValueChange={v => toggleBan(detailUser.user_id, detailUser.is_banned)}>
                          <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="active">Hoạt động (Active)</SelectItem>
                            <SelectItem value="banned">Bị khóa (Banned)</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <Separator />

                    <div className="space-y-3">
                      <h4 className="text-xs font-semibold">Hành động nguy hiểm</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <Button variant="outline" className="h-9 text-xs border-destructive/30 text-destructive hover:bg-destructive/10" onClick={() => toggleBan(detailUser.user_id, detailUser.is_banned)}>
                          {detailUser.is_banned ? <><ShieldOff className="h-3.5 w-3.5 mr-1" />Mở khóa tài khoản</> : <><Ban className="h-3.5 w-3.5 mr-1" />Khóa tài khoản</>}
                        </Button>
                        <Button variant="destructive" className="h-9 text-xs" onClick={() => setDeleteUser(detailUser)}>
                          <Trash2 className="h-3.5 w-3.5 mr-1" />Xóa vĩnh viễn
                        </Button>
                      </div>
                    </div>
                  </TabsContent>

                  {/* Tab 4: Thông tin hệ thống */}
                  <TabsContent value="system" className="p-5 space-y-4 mt-0">
                    {loadingDetail ? <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div> : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Địa chỉ IP đăng nhập</Label>
                          <div className="relative">
                            <Wifi className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input value={detailData?.last_login?.ip_address || "N/A"} disabled className="pl-9 h-9 text-sm bg-muted/50 font-mono" />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Thiết bị đăng nhập</Label>
                          <div className="relative">
                            <Monitor className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input value={detailData?.last_login?.user_agent || "N/A"} disabled className="pl-9 h-9 text-sm bg-muted/50 text-[11px]" />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Ngày đăng ký</Label>
                          <div className="relative">
                            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input value={detailData?.created_at ? formatDate(detailData.created_at) : formatDate(detailUser.created_at)} disabled className="pl-9 h-9 text-sm bg-muted/50" />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs font-medium">Đăng nhập gần nhất</Label>
                          <div className="relative">
                            <Clock className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                            <Input value={detailData?.last_sign_in ? formatDate(detailData.last_sign_in) : "N/A"} disabled className="pl-9 h-9 text-sm bg-muted/50" />
                          </div>
                        </div>
                      </div>
                    )}
                  </TabsContent>
                </Tabs>
              </div>

              {/* Footer */}
              <div className="p-4 border-t flex items-center justify-between">
                <Button variant="outline" size="sm" onClick={() => setDetailUser(null)}>
                  <ChevronLeft className="h-3.5 w-3.5 mr-1" />Quay lại
                </Button>
                <Button size="sm" onClick={saveProfile} disabled={savingProfile}>
                  <Save className="h-3.5 w-3.5 mr-1" />{savingProfile ? "Đang lưu..." : "Lưu thay đổi"}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ========== ADJUST BALANCE DIALOG ========== */}
      <Dialog open={balanceDialog} onOpenChange={setBalanceDialog}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {balanceType === "deposit" ? <><Plus className="h-5 w-5 text-emerald-500" />Nạp tiền cho {balanceUser?.username}</> : <><Minus className="h-5 w-5 text-destructive" />Trừ tiền của {balanceUser?.username}</>}
            </DialogTitle>
            <DialogDescription>Số dư hiện tại: <span className="font-bold text-primary">{formatVND(balanceUser?.balance || 0)}</span></DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Số tiền (VND)</Label><Input type="number" value={balanceAmount} onChange={e => setBalanceAmount(e.target.value)} placeholder="VD: 100000" /></div>
            <div className="space-y-2"><Label>Ghi chú</Label><Input value={balanceDesc} onChange={e => setBalanceDesc(e.target.value)} placeholder="Lý do nạp/trừ tiền..." /></div>
            {balanceAmount && !isNaN(parseFloat(balanceAmount)) && (
              <div className="p-3 rounded-lg bg-muted/50 border space-y-1">
                <div className="flex justify-between text-xs"><span className="text-muted-foreground">Số dư hiện tại</span><span>{formatVND(balanceUser?.balance || 0)}</span></div>
                <div className="flex justify-between text-xs"><span className="text-muted-foreground">{balanceType === "deposit" ? "Nạp thêm" : "Trừ đi"}</span><span className={balanceType === "deposit" ? "text-emerald-500" : "text-destructive"}>{balanceType === "deposit" ? "+" : "-"}{formatVND(parseFloat(balanceAmount) || 0)}</span></div>
                <Separator />
                <div className="flex justify-between text-sm font-bold"><span>Số dư mới</span><span className="text-primary">{formatVND((balanceUser?.balance || 0) + (balanceType === "deposit" ? 1 : -1) * (parseFloat(balanceAmount) || 0))}</span></div>
              </div>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setBalanceDialog(false)}>Hủy</Button>
            <Button onClick={handleAdjustBalance} disabled={adjusting} className={balanceType === "deduct" ? "bg-destructive hover:bg-destructive/90" : ""}>{adjusting ? "Đang xử lý..." : balanceType === "deposit" ? "Nạp tiền" : "Trừ tiền"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== BLOCK IP DIALOG ========== */}
      <Dialog open={blockIpDialog} onOpenChange={setBlockIpDialog}>
        <DialogContent className="max-w-[calc(100vw-2rem)] sm:max-w-md">
          <DialogHeader><DialogTitle className="flex items-center gap-2"><Shield className="h-5 w-5 text-orange-500" />Chặn địa chỉ IP</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2"><Label>Địa chỉ IP</Label><Input value={blockIpAddress} onChange={e => setBlockIpAddress(e.target.value)} placeholder="VD: 192.168.1.1" /></div>
            <div className="space-y-2"><Label>Lý do</Label><Input value={blockIpReason} onChange={e => setBlockIpReason(e.target.value)} placeholder="Spam, lạm dụng..." /></div>
            <div className="space-y-2">
              <Label>Liên kết user</Label>
              <Select value={blockIpUserId || "none"} onValueChange={val => setBlockIpUserId(val === "none" ? "" : val)}>
                <SelectTrigger><SelectValue placeholder="Không liên kết" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Không liên kết</SelectItem>
                  {users.map(u => <SelectItem key={u.user_id} value={u.user_id}>{u.username || u.user_id.slice(0, 8)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setBlockIpDialog(false)}>Hủy</Button>
            <Button onClick={handleBlockIp} disabled={!blockIpAddress.trim()}>Chặn IP</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ========== DELETE USER CONFIRM ========== */}
      <AlertDialog open={!!deleteUser} onOpenChange={open => !open && setDeleteUser(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-destructive"><AlertTriangle className="h-5 w-5" />Xóa người dùng vĩnh viễn</AlertDialogTitle>
            <AlertDialogDescription>Bạn sắp xóa <strong>{deleteUser?.username}</strong>. Tất cả dữ liệu sẽ bị xóa vĩnh viễn. Hành động không thể hoàn tác!</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteUser} disabled={deleting} className="bg-destructive hover:bg-destructive/90">{deleting ? "Đang xóa..." : "Xóa vĩnh viễn"}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}

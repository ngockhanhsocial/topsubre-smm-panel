import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import SweetAlert from "@/components/SweetAlert";
import { useAuth } from "@/contexts/AuthContext";
import {
  Shield, ShieldOff, Globe, Search, Eye, Trash2, RefreshCw,
  AlertTriangle, Activity, Clock, CheckCircle, XCircle, Ban,
  Lock, Unlock, Monitor, MapPin, ChevronDown, Filter, ShieldAlert,
  ShieldCheck, Fingerprint, History, Zap, AlertCircle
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

const formatDate = (d: string) =>
  new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

type SecurityTab = "overview" | "blocked_ips" | "login_logs" | "security_events" | "fraud_alerts" | "two_factor";

export default function AdminSecurity() {
  const { toast } = useToast();
  const { session } = useAuth();
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });
  const showAlert = (type: "success" | "error" | "warning", title: string, description: string) => setSweetAlert({ open: true, type, title, description });
  const [activeTab, setActiveTab] = useState<SecurityTab>("overview");
  const [loading, setLoading] = useState(true);

  // Blocked IPs
  const [blockedIps, setBlockedIps] = useState<any[]>([]);
  const [ipSearch, setIpSearch] = useState("");
  const [blockIpDialog, setBlockIpDialog] = useState(false);
  const [newIp, setNewIp] = useState("");
  const [newIpReason, setNewIpReason] = useState("");
  const [unblockConfirm, setUnblockConfirm] = useState<string | null>(null);

  // Login logs
  const [loginLogs, setLoginLogs] = useState<any[]>([]);
  const [logSearch, setLogSearch] = useState("");
  const [logStatusFilter, setLogStatusFilter] = useState("all");

  // Security events
  const [securityEvents, setSecurityEvents] = useState<any[]>([]);
  const [eventSearch, setEventSearch] = useState("");
  const [eventSeverityFilter, setEventSeverityFilter] = useState("all");
  const [eventDetail, setEventDetail] = useState<any | null>(null);

  // 2FA data
  const [twoFaUsers, setTwoFaUsers] = useState<any[]>([]);
  const [twoFaSearch, setTwoFaSearch] = useState("");
  const [disabling2fa, setDisabling2fa] = useState<string | null>(null);

  // Stats
  const [stats, setStats] = useState({
    totalBlocked: 0,
    recentLogins: 0,
    failedLogins: 0,
    unresolvedEvents: 0,
    twoFaEnabled: 0,
  });

  // Profiles cache for username lookup
  const [profilesMap, setProfilesMap] = useState<Record<string, string>>({});

  const fetchProfiles = useCallback(async () => {
    const { data } = await supabase.from("profiles").select("user_id, username");
    if (data) {
      const map: Record<string, string> = {};
      data.forEach((p: any) => { map[p.user_id] = p.username || "N/A"; });
      setProfilesMap(map);
    }
  }, []);

  const fetchBlockedIps = useCallback(async () => {
    const { data } = await supabase.from("blocked_ips").select("*").order("created_at", { ascending: false });
    setBlockedIps(data || []);
  }, []);

  const fetchLoginLogs = useCallback(async () => {
    const { data } = await supabase
      .from("login_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    setLoginLogs(data || []);
  }, []);

  const fetchSecurityEvents = useCallback(async () => {
    const { data } = await supabase
      .from("security_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    setSecurityEvents(data || []);
  }, []);

  const fetch2faUsers = useCallback(async () => {
    const { data } = await supabase
      .from("user_2fa")
      .select("*")
      .order("created_at", { ascending: false });
    setTwoFaUsers(data || []);
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchBlockedIps(), fetchLoginLogs(), fetchSecurityEvents(), fetchProfiles(), fetch2faUsers()]);
    setLoading(false);
  }, [fetchBlockedIps, fetchLoginLogs, fetchSecurityEvents, fetchProfiles, fetch2faUsers]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Compute stats
  useEffect(() => {
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
    setStats({
      totalBlocked: blockedIps.length,
      recentLogins: loginLogs.filter(l => l.created_at >= last24h).length,
      failedLogins: loginLogs.filter(l => l.status === "failed" && l.created_at >= last24h).length,
      unresolvedEvents: securityEvents.filter(e => !e.resolved).length,
      twoFaEnabled: twoFaUsers.filter(t => t.is_enabled).length,
    });
  }, [blockedIps, loginLogs, securityEvents, twoFaUsers]);

  // Block IP
  const handleBlockIp = async () => {
    if (!newIp.trim()) return;
    const { error } = await supabase.from("blocked_ips").insert({
      ip_address: newIp.trim(),
      reason: newIpReason.trim() || null,
      blocked_by: session?.user?.id,
    });
    if (error) {
      showAlert("error", "Lỗi", error.message);
    } else {
      showAlert("success", "Đã chặn IP", newIp);
      // Log security event
      await supabase.from("security_events").insert({
        event_type: "ip_blocked",
        severity: "medium",
        description: `IP ${newIp} đã bị chặn. Lý do: ${newIpReason || "Không có"}`,
        ip_address: newIp,
        user_id: session?.user?.id,
      });
      setNewIp("");
      setNewIpReason("");
      setBlockIpDialog(false);
      fetchBlockedIps();
      fetchSecurityEvents();
    }
  };

  // Unblock IP
  const handleUnblockIp = async (ip: string) => {
    await supabase.from("blocked_ips").delete().eq("ip_address", ip);
    await supabase.from("security_events").insert({
      event_type: "ip_unblocked",
      severity: "low",
      description: `IP ${ip} đã được gỡ chặn`,
      ip_address: ip,
      user_id: session?.user?.id,
    });
    showAlert("success", "Đã gỡ chặn", ip);
    setUnblockConfirm(null);
    fetchBlockedIps();
    fetchSecurityEvents();
  };

  // Resolve security event
  const handleResolveEvent = async (eventId: string) => {
    await supabase.from("security_events").update({
      resolved: true,
      resolved_by: session?.user?.id,
      resolved_at: new Date().toISOString(),
    }).eq("id", eventId);
    showAlert("success", "Đã xử lý", "Sự kiện bảo mật đã được xử lý");
    setEventDetail(null);
    fetchSecurityEvents();
  };

  // Create manual security event
  const [createEventDialog, setCreateEventDialog] = useState(false);
  const [newEvent, setNewEvent] = useState({ event_type: "warning", severity: "medium", description: "", ip_address: "" });
  const handleCreateEvent = async () => {
    if (!newEvent.description.trim()) return;
    await supabase.from("security_events").insert({
      ...newEvent,
      user_id: session?.user?.id,
    });
    showAlert("success", "Đã tạo", "Sự kiện bảo mật đã được tạo");
    setCreateEventDialog(false);
    setNewEvent({ event_type: "warning", severity: "medium", description: "", ip_address: "" });
    fetchSecurityEvents();
  };

  // Force disable 2FA for a user
  const handleForceDisable2fa = async (userId: string) => {
    setDisabling2fa(userId);
    const { error } = await supabase.from("user_2fa").delete().eq("user_id", userId);
    if (error) {
      showAlert("error", "Lỗi", error.message);
    } else {
      await supabase.from("security_events").insert({
        event_type: "2fa_disabled",
        severity: "medium",
        description: `Admin đã tắt 2FA cho user ${profilesMap[userId] || userId.slice(0, 8)}`,
        user_id: session?.user?.id,
      });
      showAlert("success", "Đã tắt 2FA", `2FA của ${profilesMap[userId] || "user"} đã bị vô hiệu hóa`);
      fetch2faUsers();
      fetchSecurityEvents();
    }
    setDisabling2fa(null);
  };

  const filtered2fa = twoFaUsers.filter(t => {
    const username = profilesMap[t.user_id] || "";
    return !twoFaSearch || username.toLowerCase().includes(twoFaSearch.toLowerCase()) || t.user_id.includes(twoFaSearch);
  });

  const handleClearOldLogs = async () => {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await supabase.from("login_logs").delete().lt("created_at", thirtyDaysAgo);
    if (!error) {
      showAlert("success", "Đã xóa", "Log cũ hơn 30 ngày đã được xóa");
      fetchLoginLogs();
    }
  };

  // Filters
  const filteredIps = blockedIps.filter(ip =>
    ip.ip_address?.includes(ipSearch) || ip.reason?.toLowerCase().includes(ipSearch.toLowerCase())
  );

  const filteredLogs = loginLogs.filter(l => {
    const matchSearch = logSearch === "" ||
      l.ip_address?.includes(logSearch) ||
      profilesMap[l.user_id]?.toLowerCase().includes(logSearch.toLowerCase()) ||
      l.location?.toLowerCase().includes(logSearch.toLowerCase());
    const matchStatus = logStatusFilter === "all" || l.status === logStatusFilter;
    return matchSearch && matchStatus;
  });

  const filteredEvents = securityEvents.filter(e => {
    const matchSearch = eventSearch === "" ||
      e.description?.toLowerCase().includes(eventSearch.toLowerCase()) ||
      e.ip_address?.includes(eventSearch);
    const matchSeverity = eventSeverityFilter === "all" || e.severity === eventSeverityFilter;
    return matchSearch && matchSeverity;
  });

  const severityColor = (s: string) => {
    switch (s) {
      case "critical": return "text-red-500 bg-red-500/10 border-red-500/30";
      case "high": return "text-orange-500 bg-orange-500/10 border-orange-500/30";
      case "medium": return "text-yellow-500 bg-yellow-500/10 border-yellow-500/30";
      case "low": return "text-green-500 bg-green-500/10 border-green-500/30";
      default: return "text-muted-foreground bg-muted";
    }
  };

  const severityLabel = (s: string) => {
    switch (s) {
      case "critical": return "Nghiêm trọng";
      case "high": return "Cao";
      case "medium": return "Trung bình";
      case "low": return "Thấp";
      default: return s;
    }
  };

  const eventTypeIcon = (t: string) => {
    switch (t) {
      case "ip_blocked": return <Ban className="h-4 w-4 text-destructive" />;
      case "ip_unblocked": return <Unlock className="h-4 w-4 text-green-500" />;
      case "login_failed": return <XCircle className="h-4 w-4 text-orange-500" />;
      case "suspicious": return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
      case "warning": return <AlertCircle className="h-4 w-4 text-yellow-500" />;
      case "fraud_detection": return <Zap className="h-4 w-4 text-red-500" />;
      default: return <ShieldAlert className="h-4 w-4 text-muted-foreground" />;
    }
  };

  // Fraud scan
  const [fraudScanning, setFraudScanning] = useState(false);
  const [fraudResults, setFraudResults] = useState<any>(null);
  const handleFraudScan = async () => {
    setFraudScanning(true);
    try {
      const { data, error } = await supabase.functions.invoke("anti-fraud", {
        body: { action: "scan_all" },
      });
      if (error) throw error;
      setFraudResults(data);
      if (data?.total_alerts === 0) {
        showAlert("success", "An toàn", "Không phát hiện hoạt động bất thường nào");
      } else {
        showAlert("warning", `${data.total_alerts} cảnh báo`, "Phát hiện hoạt động đáng ngờ. Xem chi tiết bên dưới.");
      }
      fetchSecurityEvents();
    } catch (err: any) {
      showAlert("error", "Lỗi", err.message || "Không thể quét");
    }
    setFraudScanning(false);
  };

  const fraudEvents = securityEvents.filter(e => e.event_type === "fraud_detection");
  const fraudStats = {
    total: fraudEvents.length,
    unresolved: fraudEvents.filter(e => !e.resolved).length,
    critical: fraudEvents.filter(e => e.severity === "critical" && !e.resolved).length,
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-24" />)}
          </div>
          <Skeleton className="h-96" />
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <SweetAlert open={sweetAlert.open} type={sweetAlert.type} title={sweetAlert.title} description={sweetAlert.description} onClose={() => setSweetAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-4">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <Shield className="h-5 w-5 text-destructive" />
              Bảo mật hệ thống
            </h1>
            <p className="text-sm text-muted-foreground">Giám sát & quản lý bảo mật toàn diện</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchAll}>
              <RefreshCw className="h-3.5 w-3.5 mr-1" /> Làm mới
            </Button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab("blocked_ips")}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-destructive/10">
                  <Ban className="h-5 w-5 text-destructive" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.totalBlocked}</p>
                  <p className="text-xs text-muted-foreground">IP bị chặn</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab("login_logs")}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Fingerprint className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.recentLogins}</p>
                  <p className="text-xs text-muted-foreground">Đăng nhập 24h</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab("login_logs")}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-orange-500/10">
                  <XCircle className="h-5 w-5 text-orange-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.failedLogins}</p>
                  <p className="text-xs text-muted-foreground">Thất bại 24h</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab("security_events")}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-yellow-500/10">
                  <AlertTriangle className="h-5 w-5 text-yellow-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.unresolvedEvents}</p>
                  <p className="text-xs text-muted-foreground">Chưa xử lý</p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setActiveTab("two_factor")}>
            <CardContent className="p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-500/10">
                  <Fingerprint className="h-5 w-5 text-emerald-500" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stats.twoFaEnabled}</p>
                  <p className="text-xs text-muted-foreground">2FA đang bật</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as SecurityTab)}>
          <TabsList className="w-full justify-start overflow-x-auto">
            <TabsTrigger value="overview" className="text-xs sm:text-sm">
              <Activity className="h-3.5 w-3.5 mr-1" /> Tổng quan
            </TabsTrigger>
            <TabsTrigger value="blocked_ips" className="text-xs sm:text-sm">
              <Ban className="h-3.5 w-3.5 mr-1" /> IP chặn
              {stats.totalBlocked > 0 && <Badge variant="destructive" className="ml-1 text-[10px] px-1.5">{stats.totalBlocked}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="login_logs" className="text-xs sm:text-sm">
              <History className="h-3.5 w-3.5 mr-1" /> Lịch sử đăng nhập
            </TabsTrigger>
            <TabsTrigger value="security_events" className="text-xs sm:text-sm">
              <ShieldAlert className="h-3.5 w-3.5 mr-1" /> Sự kiện bảo mật
              {stats.unresolvedEvents > 0 && <Badge variant="destructive" className="ml-1 text-[10px] px-1.5">{stats.unresolvedEvents}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="fraud_alerts" className="text-xs sm:text-sm">
              <Zap className="h-3.5 w-3.5 mr-1" /> Anti-Fraud
              {fraudStats.unresolved > 0 && <Badge variant="destructive" className="ml-1 text-[10px] px-1.5">{fraudStats.unresolved}</Badge>}
            </TabsTrigger>
            <TabsTrigger value="two_factor" className="text-xs sm:text-sm">
              <Fingerprint className="h-3.5 w-3.5 mr-1" /> 2FA
              {stats.twoFaEnabled > 0 && <Badge variant="secondary" className="ml-1 text-[10px] px-1.5">{stats.twoFaEnabled}</Badge>}
            </TabsTrigger>
          </TabsList>

          {/* ===== OVERVIEW ===== */}
          <TabsContent value="overview" className="space-y-4">
            <div className="grid md:grid-cols-2 gap-4">
              {/* Recent security events */}
              <Card>
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ShieldAlert className="h-4 w-4 text-yellow-500" />
                    Sự kiện bảo mật gần đây
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  {securityEvents.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">Không có sự kiện nào</p>
                  ) : (
                    <div className="space-y-2">
                      {securityEvents.slice(0, 8).map(e => (
                        <div key={e.id} className="flex items-start gap-2 p-2 rounded-lg hover:bg-muted/50 cursor-pointer" onClick={() => setEventDetail(e)}>
                          {eventTypeIcon(e.event_type)}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs truncate">{e.description}</p>
                            <p className="text-[10px] text-muted-foreground">{formatDate(e.created_at)}</p>
                          </div>
                          <Badge variant="outline" className={`text-[10px] shrink-0 ${severityColor(e.severity)}`}>
                            {severityLabel(e.severity)}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent login activity */}
              <Card>
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Fingerprint className="h-4 w-4 text-primary" />
                    Đăng nhập gần đây
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  {loginLogs.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">Chưa có dữ liệu đăng nhập</p>
                  ) : (
                    <div className="space-y-2">
                      {loginLogs.slice(0, 8).map(l => (
                        <div key={l.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted/50">
                          {l.status === "success" ? (
                            <CheckCircle className="h-3.5 w-3.5 text-green-500 shrink-0" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-destructive shrink-0" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium truncate">{profilesMap[l.user_id] || l.user_id?.slice(0, 8)}</p>
                            <div className="flex items-center gap-2 text-[10px] text-muted-foreground">
                              <span className="flex items-center gap-0.5"><Globe className="h-2.5 w-2.5" />{l.ip_address || "?"}</span>
                              {l.location && <span className="flex items-center gap-0.5"><MapPin className="h-2.5 w-2.5" />{l.location}</span>}
                            </div>
                          </div>
                          <span className="text-[10px] text-muted-foreground shrink-0">{formatDate(l.created_at)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Blocked IPs summary */}
              <Card>
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Ban className="h-4 w-4 text-destructive" />
                    IP đang bị chặn ({blockedIps.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  {blockedIps.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">Không có IP bị chặn</p>
                  ) : (
                    <div className="space-y-1">
                      {blockedIps.slice(0, 6).map(ip => (
                        <div key={ip.id} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50">
                          <div>
                            <p className="text-xs font-mono font-medium">{ip.ip_address}</p>
                            <p className="text-[10px] text-muted-foreground">{ip.reason || "Không có lý do"}</p>
                          </div>
                          <span className="text-[10px] text-muted-foreground">{formatDate(ip.created_at)}</span>
                        </div>
                      ))}
                      {blockedIps.length > 6 && (
                        <Button variant="link" size="sm" className="text-xs w-full" onClick={() => setActiveTab("blocked_ips")}>
                          Xem tất cả {blockedIps.length} IP →
                        </Button>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Security tips */}
              <Card>
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-green-500" />
                    Tình trạng bảo mật
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-3">
                  <SecurityCheckItem
                    label="Row Level Security (RLS)"
                    status="active"
                    description="Tất cả bảng đều bật RLS"
                  />
                  <SecurityCheckItem
                    label="Kiểm tra IP đăng nhập"
                    status="active"
                    description="Chặn IP đáng ngờ tự động"
                  />
                  <SecurityCheckItem
                    label="Cảnh báo Telegram"
                    status="active"
                    description="Gửi thông báo qua bot Telegram"
                  />
                  <SecurityCheckItem
                    label="Admin role verification"
                    status="active"
                    description="Kiểm tra quyền qua has_role() function"
                  />
                  <SecurityCheckItem
                    label="Xác thực 2 lớp (TOTP)"
                    status={stats.twoFaEnabled > 0 ? "active" : "warning"}
                    description={`${stats.twoFaEnabled} người dùng đã bật 2FA`}
                  />
                  <SecurityCheckItem
                    label="Edge Function proxy"
                    status="active"
                    description="API key ẩn qua server-side proxy"
                  />
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* ===== BLOCKED IPS ===== */}
          <TabsContent value="blocked_ips" className="space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Tìm IP hoặc lý do..." value={ipSearch} onChange={e => setIpSearch(e.target.value)} className="pl-9 h-9" />
              </div>
              <Button size="sm" onClick={() => setBlockIpDialog(true)}>
                <Ban className="h-3.5 w-3.5 mr-1" /> Chặn IP mới
              </Button>
            </div>

            <Card>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">IP Address</TableHead>
                      <TableHead className="text-xs">Lý do</TableHead>
                      <TableHead className="text-xs">Người chặn</TableHead>
                      <TableHead className="text-xs">Thời gian</TableHead>
                      <TableHead className="text-xs w-20">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredIps.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-8">
                          {ipSearch ? "Không tìm thấy" : "Không có IP bị chặn"}
                        </TableCell>
                      </TableRow>
                    ) : filteredIps.map(ip => (
                      <TableRow key={ip.id}>
                        <TableCell className="font-mono text-xs font-medium">
                          <div className="flex items-center gap-1.5">
                            <Globe className="h-3.5 w-3.5 text-destructive" />
                            {ip.ip_address}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground max-w-48 truncate">{ip.reason || "—"}</TableCell>
                        <TableCell className="text-xs">{ip.blocked_by ? (profilesMap[ip.blocked_by] || "Admin") : "System"}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(ip.created_at)}</TableCell>
                        <TableCell>
                          <Button variant="ghost" size="icon" className="h-7 w-7 text-green-600 hover:text-green-700" onClick={() => setUnblockConfirm(ip.ip_address)}>
                            <Unlock className="h-3.5 w-3.5" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* ===== LOGIN LOGS ===== */}
          <TabsContent value="login_logs" className="space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Tìm IP, user, vị trí..." value={logSearch} onChange={e => setLogSearch(e.target.value)} className="pl-9 h-9" />
                </div>
                <Select value={logStatusFilter} onValueChange={setLogStatusFilter}>
                  <SelectTrigger className="w-28 h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả</SelectItem>
                    <SelectItem value="success">Thành công</SelectItem>
                    <SelectItem value="failed">Thất bại</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button variant="outline" size="sm" onClick={handleClearOldLogs}>
                <Trash2 className="h-3.5 w-3.5 mr-1" /> Xóa log &gt;30 ngày
              </Button>
            </div>

            <Card>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Trạng thái</TableHead>
                      <TableHead className="text-xs">Người dùng</TableHead>
                      <TableHead className="text-xs">IP Address</TableHead>
                      <TableHead className="text-xs hidden md:table-cell">Vị trí</TableHead>
                      <TableHead className="text-xs hidden lg:table-cell">Thiết bị</TableHead>
                      <TableHead className="text-xs">Thời gian</TableHead>
                      <TableHead className="text-xs w-16">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLogs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-sm text-muted-foreground py-8">
                          Chưa có dữ liệu đăng nhập
                        </TableCell>
                      </TableRow>
                    ) : filteredLogs.map(l => {
                      const isBlocked = blockedIps.some(ip => ip.ip_address === l.ip_address);
                      return (
                        <TableRow key={l.id} className={l.status === "failed" ? "bg-destructive/5" : ""}>
                          <TableCell>
                            {l.status === "success" ? (
                              <Badge variant="outline" className="text-[10px] text-green-600 border-green-300 bg-green-50 dark:bg-green-900/20">
                                <CheckCircle className="h-2.5 w-2.5 mr-0.5" /> OK
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] text-destructive border-destructive/30 bg-destructive/10">
                                <XCircle className="h-2.5 w-2.5 mr-0.5" /> Fail
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-xs font-medium">{profilesMap[l.user_id] || l.user_id?.slice(0, 8)}</TableCell>
                          <TableCell className="font-mono text-xs">
                            <div className="flex items-center gap-1">
                              {l.ip_address || "?"}
                              {isBlocked && <Badge variant="destructive" className="text-[9px] px-1">Blocked</Badge>}
                            </div>
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground hidden md:table-cell">
                            {l.location ? <span className="flex items-center gap-0.5"><MapPin className="h-3 w-3" />{l.location}</span> : "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground hidden lg:table-cell max-w-32 truncate">
                            {l.user_agent ? parseUserAgent(l.user_agent) : "—"}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{formatDate(l.created_at)}</TableCell>
                          <TableCell>
                            {!isBlocked && l.ip_address && (
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => {
                                setNewIp(l.ip_address);
                                setNewIpReason(`Đăng nhập thất bại từ IP này`);
                                setBlockIpDialog(true);
                              }}>
                                <Ban className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* ===== SECURITY EVENTS ===== */}
          <TabsContent value="security_events" className="space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 sm:w-64">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Tìm sự kiện..." value={eventSearch} onChange={e => setEventSearch(e.target.value)} className="pl-9 h-9" />
                </div>
                <Select value={eventSeverityFilter} onValueChange={setEventSeverityFilter}>
                  <SelectTrigger className="w-32 h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Tất cả</SelectItem>
                    <SelectItem value="critical">Nghiêm trọng</SelectItem>
                    <SelectItem value="high">Cao</SelectItem>
                    <SelectItem value="medium">Trung bình</SelectItem>
                    <SelectItem value="low">Thấp</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <Button size="sm" onClick={() => setCreateEventDialog(true)}>
                <ShieldAlert className="h-3.5 w-3.5 mr-1" /> Tạo sự kiện
              </Button>
            </div>

            <Card>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs w-10"></TableHead>
                      <TableHead className="text-xs">Mô tả</TableHead>
                      <TableHead className="text-xs">Mức độ</TableHead>
                      <TableHead className="text-xs hidden md:table-cell">IP</TableHead>
                      <TableHead className="text-xs">Trạng thái</TableHead>
                      <TableHead className="text-xs">Thời gian</TableHead>
                      <TableHead className="text-xs w-20">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredEvents.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-sm text-muted-foreground py-8">
                          Không có sự kiện nào
                        </TableCell>
                      </TableRow>
                    ) : filteredEvents.map(e => (
                      <TableRow key={e.id} className={!e.resolved && e.severity === "critical" ? "bg-destructive/5" : ""}>
                        <TableCell>{eventTypeIcon(e.event_type)}</TableCell>
                        <TableCell className="text-xs max-w-64 truncate cursor-pointer hover:text-primary" onClick={() => setEventDetail(e)}>
                          {e.description}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`text-[10px] ${severityColor(e.severity)}`}>
                            {severityLabel(e.severity)}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-muted-foreground hidden md:table-cell">{e.ip_address || "—"}</TableCell>
                        <TableCell>
                          {e.resolved ? (
                            <Badge variant="outline" className="text-[10px] text-green-600 border-green-300 bg-green-50 dark:bg-green-900/20">
                              <CheckCircle className="h-2.5 w-2.5 mr-0.5" /> Đã xử lý
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-yellow-600 border-yellow-300 bg-yellow-50 dark:bg-yellow-900/20">
                              <Clock className="h-2.5 w-2.5 mr-0.5" /> Chờ xử lý
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap">{formatDate(e.created_at)}</TableCell>
                        <TableCell>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-7 w-7">
                                <ChevronDown className="h-3.5 w-3.5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => setEventDetail(e)}>
                                <Eye className="h-3.5 w-3.5 mr-2" /> Chi tiết
                              </DropdownMenuItem>
                              {!e.resolved && (
                                <DropdownMenuItem onClick={() => handleResolveEvent(e.id)}>
                                  <CheckCircle className="h-3.5 w-3.5 mr-2" /> Đánh dấu xử lý
                                </DropdownMenuItem>
                              )}
                              {e.ip_address && !blockedIps.some(ip => ip.ip_address === e.ip_address) && (
                                <DropdownMenuItem onClick={() => {
                                  setNewIp(e.ip_address);
                                  setNewIpReason(e.description);
                                  setBlockIpDialog(true);
                                }}>
                                  <Ban className="h-3.5 w-3.5 mr-2" /> Chặn IP này
                                </DropdownMenuItem>
                              )}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>

          {/* ===== FRAUD ALERTS ===== */}
          <TabsContent value="fraud_alerts" className="space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <div className="grid grid-cols-3 gap-3">
                  <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold">{fraudStats.total}</p><p className="text-[10px] text-muted-foreground">Tổng cảnh báo</p></CardContent></Card>
                  <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold text-orange-500">{fraudStats.unresolved}</p><p className="text-[10px] text-muted-foreground">Chưa xử lý</p></CardContent></Card>
                  <Card><CardContent className="p-3 text-center"><p className="text-lg font-bold text-destructive">{fraudStats.critical}</p><p className="text-[10px] text-muted-foreground">Nghiêm trọng</p></CardContent></Card>
                </div>
              </div>
              <Button onClick={handleFraudScan} disabled={fraudScanning} variant="destructive" size="sm" className="gap-1.5">
                {fraudScanning ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Zap className="h-3.5 w-3.5" />}
                Quét toàn bộ
              </Button>
            </div>

            {fraudResults && fraudResults.total_alerts > 0 && (
              <Card className="border-orange-500/30 bg-orange-500/5">
                <CardHeader className="py-3 px-4">
                  <CardTitle className="text-sm flex items-center gap-2 text-orange-600">
                    <AlertTriangle className="h-4 w-4" />
                    Kết quả quét: {fraudResults.total_alerts} cảnh báo
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4 pb-4 space-y-2">
                  {fraudResults.alerts.map((a: any, i: number) => (
                    <div key={i} className="flex items-center gap-2 p-2 rounded-lg bg-background border text-sm">
                      <Badge variant={a.severity === "critical" ? "destructive" : "secondary"} className="text-[10px]">
                        {a.severity}
                      </Badge>
                      <span className="flex-1">
                        {a.type === "brute_force" && `IP ${a.ip}: ${a.count} lần thất bại`}
                        {a.type === "multiple_ips" && `User đăng nhập từ ${a.ip_count} IP khác nhau`}
                      </span>
                      {a.ip && (
                        <Button size="sm" variant="destructive" className="h-7 text-xs" onClick={async () => {
                          const { data: existing } = await supabase.from("blocked_ips").select("id").eq("ip_address", a.ip).maybeSingle();
                          if (!existing) {
                            await supabase.from("blocked_ips").insert({ ip_address: a.ip, reason: `Auto-fraud: ${a.count} failed attempts`, blocked_by: session?.user?.id });
                            showAlert("success", "Đã chặn", a.ip);
                            fetchBlockedIps();
                          } else {
                            showAlert("warning", "Đã chặn rồi", `IP ${a.ip} đã trong danh sách chặn`);
                          }
                        }}>
                          <Ban className="h-3 w-3 mr-1" />Chặn
                        </Button>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader className="py-3 px-4">
                <CardTitle className="text-sm">Lịch sử phát hiện gian lận</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y">
                  {fraudEvents.length === 0 ? (
                    <div className="py-8 text-center text-muted-foreground">
                      <ShieldCheck className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">Không có cảnh báo gian lận</p>
                    </div>
                  ) : fraudEvents.slice(0, 50).map(e => (
                    <div key={e.id} className="flex items-start gap-3 p-3 hover:bg-muted/30">
                      <div className={`p-1.5 rounded-lg ${severityColor(e.severity)}`}>
                        <Zap className="h-3.5 w-3.5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm">{e.description}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px] text-muted-foreground">{formatDate(e.created_at)}</span>
                          {e.ip_address && <span className="text-[10px] text-muted-foreground">IP: {e.ip_address}</span>}
                          {e.user_id && <span className="text-[10px] text-muted-foreground">User: {profilesMap[e.user_id] || e.user_id.slice(0, 8)}</span>}
                          <Badge variant="outline" className={`text-[9px] ${severityColor(e.severity)}`}>{severityLabel(e.severity)}</Badge>
                        </div>
                      </div>
                      {!e.resolved ? (
                        <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => handleResolveEvent(e.id)}>
                          <CheckCircle className="h-3 w-3 mr-1" />Xử lý
                        </Button>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-green-500 border-green-500/30">Đã xử lý</Badge>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* ===== TWO FACTOR AUTH ===== */}
          <TabsContent value="two_factor" className="space-y-3">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input placeholder="Tìm username..." value={twoFaSearch} onChange={e => setTwoFaSearch(e.target.value)} className="pl-9 h-9" />
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-xs">{stats.twoFaEnabled} đang bật / {twoFaUsers.length} tổng</Badge>
              </div>
            </div>

            <Card>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Username</TableHead>
                      <TableHead className="text-xs text-center">Trạng thái</TableHead>
                      <TableHead className="text-xs">Xác nhận lúc</TableHead>
                      <TableHead className="text-xs text-center">Mã dự phòng</TableHead>
                      <TableHead className="text-xs">Ngày tạo</TableHead>
                      <TableHead className="text-xs w-24">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered2fa.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-sm text-muted-foreground py-8">
                          {twoFaSearch ? "Không tìm thấy" : "Chưa có người dùng nào thiết lập 2FA"}
                        </TableCell>
                      </TableRow>
                    ) : filtered2fa.map(t => (
                      <TableRow key={t.id}>
                        <TableCell className="text-xs font-medium">{profilesMap[t.user_id] || t.user_id.slice(0, 8)}</TableCell>
                        <TableCell className="text-center">
                          {t.is_enabled ? (
                            <Badge variant="default" className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/30">Đang bật</Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px]">Chưa xác nhận</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {t.verified_at ? formatDate(t.verified_at) : "—"}
                        </TableCell>
                        <TableCell className="text-center text-xs">
                          {t.backup_codes?.length || 0} còn lại
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatDate(t.created_at)}</TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-xs text-destructive hover:text-destructive"
                            disabled={disabling2fa === t.user_id}
                            onClick={() => handleForceDisable2fa(t.user_id)}
                          >
                            <ShieldOff className="h-3.5 w-3.5 mr-1" />
                            {disabling2fa === t.user_id ? "..." : "Tắt 2FA"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>

            {/* Info card */}
            <Card className="border-primary/20 bg-primary/5">
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  <Fingerprint className="h-5 w-5 text-primary mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Quản lý xác thực 2 lớp (TOTP)</p>
                    <p className="text-xs text-muted-foreground">
                      Admin có thể tắt 2FA cho người dùng khi họ mất thiết bị xác thực. 
                      Người dùng có thể tự thiết lập lại 2FA trong phần Tài khoản.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* ===== DIALOGS ===== */}

      {/* Block IP Dialog */}
      <Dialog open={blockIpDialog} onOpenChange={setBlockIpDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-destructive" /> Chặn địa chỉ IP
            </DialogTitle>
            <DialogDescription>IP bị chặn sẽ không thể đăng nhập hoặc đăng ký</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Địa chỉ IP</Label>
              <Input value={newIp} onChange={e => setNewIp(e.target.value)} placeholder="xxx.xxx.xxx.xxx" className="mt-1 font-mono" />
            </div>
            <div>
              <Label className="text-xs">Lý do (tùy chọn)</Label>
              <Textarea value={newIpReason} onChange={e => setNewIpReason(e.target.value)} placeholder="Lý do chặn..." className="mt-1" rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setBlockIpDialog(false)}>Hủy</Button>
            <Button variant="destructive" size="sm" onClick={handleBlockIp} disabled={!newIp.trim()}>
              <Ban className="h-3.5 w-3.5 mr-1" /> Chặn IP
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Unblock Confirm */}
      <AlertDialog open={!!unblockConfirm} onOpenChange={() => setUnblockConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Gỡ chặn IP?</AlertDialogTitle>
            <AlertDialogDescription>
              IP <span className="font-mono font-medium">{unblockConfirm}</span> sẽ có thể truy cập hệ thống lại.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={() => unblockConfirm && handleUnblockIp(unblockConfirm)}>Gỡ chặn</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Event Detail Dialog */}
      <Dialog open={!!eventDetail} onOpenChange={() => setEventDetail(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-yellow-500" /> Chi tiết sự kiện bảo mật
            </DialogTitle>
          </DialogHeader>
          {eventDetail && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label className="text-[10px] text-muted-foreground">Loại sự kiện</Label>
                  <p className="text-sm font-medium flex items-center gap-1 mt-0.5">
                    {eventTypeIcon(eventDetail.event_type)} {eventDetail.event_type}
                  </p>
                </div>
                <div>
                  <Label className="text-[10px] text-muted-foreground">Mức độ</Label>
                  <Badge variant="outline" className={`text-xs mt-0.5 ${severityColor(eventDetail.severity)}`}>
                    {severityLabel(eventDetail.severity)}
                  </Badge>
                </div>
                <div>
                  <Label className="text-[10px] text-muted-foreground">Trạng thái</Label>
                  <p className="text-sm mt-0.5">
                    {eventDetail.resolved ? (
                      <span className="text-green-600 flex items-center gap-1"><CheckCircle className="h-3.5 w-3.5" /> Đã xử lý</span>
                    ) : (
                      <span className="text-yellow-600 flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Chờ xử lý</span>
                    )}
                  </p>
                </div>
                <div>
                  <Label className="text-[10px] text-muted-foreground">IP Address</Label>
                  <p className="text-sm font-mono mt-0.5">{eventDetail.ip_address || "—"}</p>
                </div>
              </div>
              <Separator />
              <div>
                <Label className="text-[10px] text-muted-foreground">Mô tả</Label>
                <p className="text-sm mt-1">{eventDetail.description}</p>
              </div>
              <div>
                <Label className="text-[10px] text-muted-foreground">Thời gian</Label>
                <p className="text-sm mt-0.5">{formatDate(eventDetail.created_at)}</p>
              </div>
              {eventDetail.resolved_at && (
                <div>
                  <Label className="text-[10px] text-muted-foreground">Xử lý lúc</Label>
                  <p className="text-sm mt-0.5">{formatDate(eventDetail.resolved_at)} bởi {profilesMap[eventDetail.resolved_by] || "Admin"}</p>
                </div>
              )}
              {eventDetail.metadata && Object.keys(eventDetail.metadata).length > 0 && (
                <div>
                  <Label className="text-[10px] text-muted-foreground">Metadata</Label>
                  <pre className="text-xs bg-muted p-2 rounded mt-1 overflow-x-auto">{JSON.stringify(eventDetail.metadata, null, 2)}</pre>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {eventDetail && !eventDetail.resolved && (
              <Button size="sm" onClick={() => handleResolveEvent(eventDetail.id)}>
                <CheckCircle className="h-3.5 w-3.5 mr-1" /> Đánh dấu đã xử lý
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Event Dialog */}
      <Dialog open={createEventDialog} onOpenChange={setCreateEventDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-yellow-500" /> Tạo sự kiện bảo mật
            </DialogTitle>
            <DialogDescription>Ghi nhận sự kiện bảo mật thủ công</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Loại sự kiện</Label>
                <Select value={newEvent.event_type} onValueChange={v => setNewEvent(prev => ({ ...prev, event_type: v }))}>
                  <SelectTrigger className="mt-1 h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="warning">Cảnh báo</SelectItem>
                    <SelectItem value="suspicious">Đáng ngờ</SelectItem>
                    <SelectItem value="login_failed">Đăng nhập thất bại</SelectItem>
                    <SelectItem value="ip_blocked">Chặn IP</SelectItem>
                    <SelectItem value="other">Khác</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="text-xs">Mức độ</Label>
                <Select value={newEvent.severity} onValueChange={v => setNewEvent(prev => ({ ...prev, severity: v }))}>
                  <SelectTrigger className="mt-1 h-9 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Thấp</SelectItem>
                    <SelectItem value="medium">Trung bình</SelectItem>
                    <SelectItem value="high">Cao</SelectItem>
                    <SelectItem value="critical">Nghiêm trọng</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">IP liên quan (tùy chọn)</Label>
              <Input value={newEvent.ip_address} onChange={e => setNewEvent(prev => ({ ...prev, ip_address: e.target.value }))} placeholder="xxx.xxx.xxx.xxx" className="mt-1 font-mono h-9" />
            </div>
            <div>
              <Label className="text-xs">Mô tả chi tiết</Label>
              <Textarea value={newEvent.description} onChange={e => setNewEvent(prev => ({ ...prev, description: e.target.value }))} placeholder="Mô tả sự kiện bảo mật..." className="mt-1" rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setCreateEventDialog(false)}>Hủy</Button>
            <Button size="sm" onClick={handleCreateEvent} disabled={!newEvent.description.trim()}>
              <ShieldAlert className="h-3.5 w-3.5 mr-1" /> Tạo sự kiện
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

// Helper components
function SecurityCheckItem({ label, status, description }: { label: string; status: "active" | "inactive" | "warning"; description: string }) {
  return (
    <div className="flex items-center gap-3 p-2 rounded-lg bg-muted/30">
      {status === "active" ? (
        <ShieldCheck className="h-4 w-4 text-green-500 shrink-0" />
      ) : status === "warning" ? (
        <AlertTriangle className="h-4 w-4 text-yellow-500 shrink-0" />
      ) : (
        <ShieldOff className="h-4 w-4 text-destructive shrink-0" />
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium">{label}</p>
        <p className="text-[10px] text-muted-foreground">{description}</p>
      </div>
      <Badge variant="outline" className={`text-[10px] ${status === "active" ? "text-green-600 border-green-300" : status === "warning" ? "text-yellow-600 border-yellow-300" : "text-destructive border-destructive/30"}`}>
        {status === "active" ? "Bật" : status === "warning" ? "Cảnh báo" : "Tắt"}
      </Badge>
    </div>
  );
}

function parseUserAgent(ua: string): string {
  if (!ua) return "—";
  if (ua.includes("Chrome")) return "Chrome";
  if (ua.includes("Firefox")) return "Firefox";
  if (ua.includes("Safari")) return "Safari";
  if (ua.includes("Edge")) return "Edge";
  if (ua.includes("Mobile")) return "Mobile";
  return ua.slice(0, 30);
}

import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { useAdminPermissions } from "@/hooks/useAdminPermissions";
import { Crown, Shield, Users, Search, Plus, Edit, Trash2, UserCheck, ShieldCheck, ShieldAlert } from "lucide-react";
import SweetAlert from "@/components/SweetAlert";

const roleLabels: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  admin: { label: "Super Admin", color: "bg-red-500", icon: ShieldAlert },
  manager: { label: "Manager", color: "bg-blue-500", icon: ShieldCheck },
  staff: { label: "Staff", color: "bg-amber-500", icon: UserCheck },
  user: { label: "User", color: "bg-muted", icon: Users },
};

const allPermissions = [
  { key: "view_dashboard", label: "Xem Dashboard", group: "Tổng quan" },
  { key: "view_orders", label: "Xem đơn hàng", group: "Đơn hàng" },
  { key: "manage_orders", label: "Quản lý đơn hàng", group: "Đơn hàng" },
  { key: "view_tickets", label: "Xem tickets", group: "Hỗ trợ" },
  { key: "manage_tickets", label: "Quản lý tickets", group: "Hỗ trợ" },
  { key: "view_users", label: "Xem người dùng", group: "Người dùng" },
  { key: "manage_users", label: "Quản lý người dùng", group: "Người dùng" },
  { key: "view_services", label: "Xem dịch vụ", group: "Dịch vụ" },
  { key: "manage_services", label: "Quản lý dịch vụ", group: "Dịch vụ" },
  { key: "view_transactions", label: "Xem giao dịch", group: "Tài chính" },
  { key: "manage_transactions", label: "Quản lý giao dịch", group: "Tài chính" },
  { key: "view_notifications", label: "Xem thông báo", group: "Thông báo" },
  { key: "manage_notifications", label: "Quản lý thông báo", group: "Thông báo" },
  { key: "manage_settings", label: "Quản lý cài đặt", group: "Hệ thống" },
  { key: "manage_security", label: "Quản lý bảo mật", group: "Hệ thống" },
  { key: "manage_roles", label: "Quản lý phân quyền", group: "Hệ thống" },
  { key: "view_audit_logs", label: "Xem audit log", group: "Hệ thống" },
];

export default function AdminRoles() {
  const { user, isAdmin } = useAuth();
  const { logAction } = useAdminPermissions();
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"users" | "permissions">("users");
  
  // Add role dialog
  const [addDialog, setAddDialog] = useState(false);
  const [addEmail, setAddEmail] = useState("");
  const [addRole, setAddRole] = useState<string>("staff");
  const [addLoading, setAddLoading] = useState(false);
  
  const [alert, setAlert] = useState<{ open: boolean; type: "success" | "error"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    setLoading(true);
    const [rolesRes, permsRes] = await Promise.all([
      supabase.from("user_roles").select("*").in("role", ["admin", "manager", "staff"]),
      supabase.from("admin_permissions").select("*").order("role").order("permission"),
    ]);

    // Fetch profile info for admin users
    const roles = rolesRes.data || [];
    if (roles.length > 0) {
      const userIds = [...new Set(roles.map(r => r.user_id))];
      const { data: profiles } = await supabase.from("profiles").select("user_id, username, full_name").in("user_id", userIds);
      const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));
      
      const enriched = roles.map(r => ({
        ...r,
        username: profileMap.get(r.user_id)?.username || "—",
        full_name: profileMap.get(r.user_id)?.full_name || "",
      }));
      setAdminUsers(enriched);
    } else {
      setAdminUsers([]);
    }
    
    setPermissions(permsRes.data || []);
    setLoading(false);
  };

  const addUserRole = async () => {
    if (!addEmail.trim()) return;
    setAddLoading(true);
    try {
      // Find user by email via admin-users function or by username
      const { data: profiles } = await supabase.from("profiles").select("user_id, username").or(`username.eq.${addEmail}`);
      
      if (!profiles || profiles.length === 0) {
        setAlert({ open: true, type: "error", title: "Không tìm thấy", description: "Không tìm thấy user với username này" });
        setAddLoading(false);
        return;
      }

      const targetUserId = profiles[0].user_id;
      
      // Check if already has this role
      const existing = adminUsers.find(u => u.user_id === targetUserId && u.role === addRole);
      if (existing) {
        setAlert({ open: true, type: "error", title: "Đã tồn tại", description: "User đã có role này" });
        setAddLoading(false);
        return;
      }

      const { error } = await supabase.from("user_roles").insert({ user_id: targetUserId, role: addRole } as any);
      if (error) throw error;

      await logAction("add_role", "user_roles", targetUserId, { role: addRole, username: profiles[0].username });
      
      setAlert({ open: true, type: "success", title: "Đã thêm", description: `Đã gán role ${addRole} cho ${profiles[0].username}` });
      setAddDialog(false);
      setAddEmail("");
      fetchData();
    } catch (e: any) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: e.message });
    }
    setAddLoading(false);
  };

  const removeRole = async (roleEntry: any) => {
    if (roleEntry.role === "admin") {
      toast({ title: "Không thể xóa", description: "Không thể xóa quyền Super Admin", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("user_roles").delete().eq("id", roleEntry.id);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
      return;
    }
    await logAction("remove_role", "user_roles", roleEntry.user_id, { role: roleEntry.role, username: roleEntry.username });
    toast({ title: "Đã xóa role" });
    fetchData();
  };

  const togglePermission = async (permId: string, currentValue: boolean) => {
    const { error } = await supabase.from("admin_permissions").update({ is_allowed: !currentValue } as any).eq("id", permId);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
      return;
    }
    setPermissions(prev => prev.map(p => p.id === permId ? { ...p, is_allowed: !currentValue } : p));
    await logAction("update_permission", "admin_permissions", permId, { is_allowed: !currentValue });
  };

  const filtered = adminUsers.filter(u =>
    !search || u.username?.toLowerCase().includes(search.toLowerCase()) || u.role?.includes(search.toLowerCase())
  );

  const permGroups = ["staff", "manager"].map(role => ({
    role,
    permissions: permissions.filter(p => p.role === role),
  }));

  if (!isAdmin) {
    return (
      <AdminLayout>
        <div className="flex flex-col items-center justify-center py-20">
          <Shield className="h-12 w-12 text-destructive mb-4" />
          <h2 className="text-xl font-bold mb-2">Không có quyền truy cập</h2>
          <p className="text-muted-foreground">Chỉ Super Admin mới có thể quản lý phân quyền</p>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <SweetAlert open={alert.open} type={alert.type} title={alert.title} description={alert.description} onClose={() => setAlert(a => ({ ...a, open: false }))} />

      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10"><Crown className="h-5 w-5 text-primary" /></div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Phân quyền Admin</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">Quản lý vai trò Staff, Manager, Super Admin</p>
            </div>
          </div>
          <Button onClick={() => setAddDialog(true)} className="gap-2"><Plus className="h-4 w-4" />Thêm role</Button>
        </div>

        {/* Role summary */}
        <div className="grid grid-cols-3 gap-3">
          {(["admin", "manager", "staff"] as const).map(role => {
            const cfg = roleLabels[role];
            const count = adminUsers.filter(u => u.role === role).length;
            return (
              <Card key={role}>
                <CardContent className="p-4 flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-xl ${cfg.color} flex items-center justify-center`}>
                    <cfg.icon className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <p className="text-lg font-bold">{count}</p>
                    <p className="text-xs text-muted-foreground">{cfg.label}</p>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <Button variant={tab === "users" ? "default" : "outline"} size="sm" onClick={() => setTab("users")}>
            <Users className="h-4 w-4 mr-2" />Danh sách Admin
          </Button>
          <Button variant={tab === "permissions" ? "default" : "outline"} size="sm" onClick={() => setTab("permissions")}>
            <Shield className="h-4 w-4 mr-2" />Cấu hình quyền
          </Button>
        </div>

        {tab === "users" && (
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <Search className="h-4 w-4 text-muted-foreground" />
                <Input placeholder="Tìm theo username hoặc role..." value={search} onChange={e => setSearch(e.target.value)} className="max-w-xs" />
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {/* Mobile cards */}
              <div className="md:hidden divide-y">
                {loading ? (
                  <div className="text-center py-8 text-muted-foreground">Đang tải...</div>
                ) : filtered.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">Không có admin nào</div>
                ) : filtered.map(u => {
                  const cfg = roleLabels[u.role] || roleLabels.user;
                  return (
                    <div key={u.id} className="p-3 flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{u.username}</p>
                        <p className="text-xs text-muted-foreground">{u.full_name}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className={`${cfg.color} text-white border-0 text-[10px]`}>{cfg.label}</Badge>
                        {u.role !== "admin" && (
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => removeRole(u)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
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
                    <TableHead>Username</TableHead>
                    <TableHead>Tên</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={4} className="text-center py-8">Đang tải...</TableCell></TableRow>
                  ) : filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Không có admin nào</TableCell></TableRow>
                  ) : filtered.map(u => {
                    const cfg = roleLabels[u.role] || roleLabels.user;
                    return (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.username}</TableCell>
                        <TableCell className="text-muted-foreground">{u.full_name}</TableCell>
                        <TableCell>
                          <Badge className={`${cfg.color} text-white border-0`}>{cfg.label}</Badge>
                        </TableCell>
                        <TableCell>
                          {u.role !== "admin" && (
                            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => removeRole(u)}>
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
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
        )}

        {tab === "permissions" && (
          <div className="grid md:grid-cols-2 gap-4">
            {permGroups.map(({ role, permissions: perms }) => {
              const cfg = roleLabels[role];
              const grouped = allPermissions.reduce((acc, p) => {
                if (!acc[p.group]) acc[p.group] = [];
                const dbPerm = perms.find(dp => dp.permission === p.key);
                acc[p.group].push({ ...p, dbPerm });
                return acc;
              }, {} as Record<string, any[]>);

              return (
                <Card key={role}>
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Badge className={`${cfg.color} text-white border-0`}>{cfg.label}</Badge>
                      <span className="text-muted-foreground text-sm font-normal">— Quyền hạn</span>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {Object.entries(grouped).map(([group, items]) => (
                      <div key={group}>
                        <p className="text-xs font-semibold uppercase text-muted-foreground mb-2">{group}</p>
                        <div className="space-y-2">
                          {items.map((item: any) => (
                            <div key={item.key} className="flex items-center justify-between">
                              <Label className="text-sm cursor-pointer">{item.label}</Label>
                              <Switch
                                checked={item.dbPerm?.is_allowed ?? false}
                                onCheckedChange={() => item.dbPerm && togglePermission(item.dbPerm.id, item.dbPerm.is_allowed)}
                                disabled={!item.dbPerm}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Role Dialog */}
      <Dialog open={addDialog} onOpenChange={setAddDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Thêm Admin Role</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Username</Label>
              <Input value={addEmail} onChange={e => setAddEmail(e.target.value)} placeholder="Nhập username..." />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={addRole} onValueChange={setAddRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="staff">Staff — Quyền hạn chế</SelectItem>
                  <SelectItem value="manager">Manager — Hầu hết quyền</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialog(false)}>Hủy</Button>
            <Button onClick={addUserRole} disabled={addLoading || !addEmail.trim()}>
              {addLoading ? "Đang thêm..." : "Thêm role"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

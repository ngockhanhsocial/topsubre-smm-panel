import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import {
  GripVertical, Eye, EyeOff, Edit, ArrowUp, ArrowDown, RotateCcw, Save, Plus, Trash2, AlertTriangle
} from "lucide-react";

interface MenuItem {
  id: string;
  menu_key: string;
  label: string;
  icon: string;
  href: string;
  is_visible: boolean;
  sort_order: number;
  menu_group: string;
  is_system: boolean;
}

const groupLabels: Record<string, string> = {
  main: "Menu chính",
  extra: "Tính năng",
  tools: "Tiện ích",
  admin: "Quản trị",
};

export default function MenuConfigTab() {
  const { toast } = useToast();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editDialog, setEditDialog] = useState(false);
  const [editItem, setEditItem] = useState<MenuItem | null>(null);
  const [form, setForm] = useState({ label: "", icon: "", href: "" });

  // Add new menu
  const [addDialog, setAddDialog] = useState(false);
  const [addForm, setAddForm] = useState({ label: "", icon: "📄", href: "/", menu_group: "extra", menu_key: "" });

  // Delete confirmation
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [deleteItem, setDeleteItem] = useState<MenuItem | null>(null);

  useEffect(() => { fetchItems(); }, []);

  const fetchItems = async () => {
    setLoading(true);
    const { data } = await (supabase as any).from("menu_config").select("*").order("sort_order");
    setItems(data || []);
    setLoading(false);
  };

  const toggleVisibility = async (item: MenuItem) => {
    const newVal = !item.is_visible;
    await (supabase as any).from("menu_config").update({ is_visible: newVal }).eq("id", item.id);
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, is_visible: newVal } : i));
    toast({ title: newVal ? "✅ Đã hiện mục" : "🙈 Đã ẩn mục" });
  };

  const moveItem = async (index: number, direction: "up" | "down") => {
    const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order);
    const targetIndex = direction === "up" ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;

    const current = sorted[index];
    const target = sorted[targetIndex];

    const tempOrder = current.sort_order;
    current.sort_order = target.sort_order;
    target.sort_order = tempOrder;

    await Promise.all([
      (supabase as any).from("menu_config").update({ sort_order: current.sort_order }).eq("id", current.id),
      (supabase as any).from("menu_config").update({ sort_order: target.sort_order }).eq("id", target.id),
    ]);

    setItems(prev => {
      const updated = [...prev];
      const ci = updated.findIndex(i => i.id === current.id);
      const ti = updated.findIndex(i => i.id === target.id);
      if (ci >= 0) updated[ci] = { ...updated[ci], sort_order: current.sort_order };
      if (ti >= 0) updated[ti] = { ...updated[ti], sort_order: target.sort_order };
      return updated;
    });
    toast({ title: "✅ Đã di chuyển" });
  };

  const openEdit = (item: MenuItem) => {
    setEditItem(item);
    setForm({ label: item.label, icon: item.icon, href: item.href });
    setEditDialog(true);
  };

  const saveEdit = async () => {
    if (!editItem) return;
    setSaving(true);
    const { error } = await (supabase as any).from("menu_config").update({
      label: form.label,
      icon: form.icon,
      href: form.href,
    }).eq("id", editItem.id);
    setSaving(false);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
      return;
    }
    setItems(prev => prev.map(i => i.id === editItem.id ? { ...i, ...form } : i));
    setEditDialog(false);
    toast({ title: "✅ Đã cập nhật" });
  };

  // Add new menu item
  const openAddDialog = () => {
    const maxOrder = items.reduce((max, i) => Math.max(max, i.sort_order), 0);
    setAddForm({ label: "", icon: "📄", href: "/", menu_group: "extra", menu_key: "" });
    setAddDialog(true);
  };

  const saveNewItem = async () => {
    if (!addForm.label.trim()) {
      toast({ title: "Lỗi", description: "Vui lòng nhập tên menu", variant: "destructive" });
      return;
    }
    const menuKey = addForm.menu_key.trim() || addForm.label.toLowerCase().replace(/[^a-z0-9]/g, "_").replace(/_+/g, "_");
    const maxOrder = items.reduce((max, i) => Math.max(max, i.sort_order), 0);

    setSaving(true);
    const { error } = await (supabase as any).from("menu_config").insert({
      menu_key: menuKey,
      label: addForm.label.trim(),
      icon: addForm.icon || "📄",
      href: addForm.href || "/",
      menu_group: addForm.menu_group,
      sort_order: maxOrder + 1,
      is_visible: true,
      is_system: false,
    });
    setSaving(false);

    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "✅ Đã thêm mục menu mới" });
    setAddDialog(false);
    fetchItems();
  };

  // Delete menu item
  const confirmDelete = (item: MenuItem) => {
    setDeleteItem(item);
    setDeleteDialog(true);
  };

  const executeDelete = async () => {
    if (!deleteItem) return;
    const { error } = await (supabase as any).from("menu_config").delete().eq("id", deleteItem.id);
    if (error) {
      toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    } else {
      setItems(prev => prev.filter(i => i.id !== deleteItem.id));
      toast({ title: "✅ Đã xóa mục menu" });
    }
    setDeleteDialog(false);
    setDeleteItem(null);
  };

  const resetDefaults = async () => {
    const defaults = [
      { key: "home", label: "Trang chủ", icon: "🏠", href: "/dashboard", order: 1, group: "main" },
      { key: "account", label: "Thông tin tài khoản", icon: "👤", href: "/account", order: 2, group: "main" },
      { key: "deposit", label: "Nạp Tiền", icon: "🏦", href: "/deposit", order: 3, group: "main" },
      { key: "support", label: "Liên Hệ Hỗ Trợ", icon: "💬", href: "/support", order: 4, group: "main" },
      { key: "favorites", label: "Dịch vụ yêu thích", icon: "❤️", href: "/favorites", order: 5, group: "extra" },
      { key: "referral", label: "Giới thiệu bạn bè", icon: "🎁", href: "/referral", order: 6, group: "extra" },
      { key: "activity", label: "Nhật ký hoạt động", icon: "📋", href: "/activity-log", order: 7, group: "extra" },
      { key: "pricing", label: "Bảng giá & Cấp bậc", icon: "💰", href: "/pricing", order: 8, group: "extra" },
      { key: "status", label: "Trạng thái hệ thống", icon: "📡", href: "/status", order: 9, group: "extra" },
      { key: "api", label: "API Docs", icon: "🔗", href: "/api-docs", order: 10, group: "extra" },
      { key: "tools", label: "Tiện Ích Miễn Phí", icon: "🛠️", href: "/tools", order: 11, group: "tools" },
      { key: "admin", label: "Quản Trị Viên", icon: "🛡️", href: "/admin", order: 12, group: "admin" },
    ];
    for (const d of defaults) {
      await (supabase as any).from("menu_config").update({
        label: d.label, icon: d.icon, href: d.href, sort_order: d.order, is_visible: true, menu_group: d.group,
      }).eq("menu_key", d.key);
    }
    toast({ title: "✅ Đã khôi phục mặc định" });
    fetchItems();
  };

  const sorted = [...items].sort((a, b) => a.sort_order - b.sort_order);

  const groups = ["main", "extra", "tools", "admin"];
  const groupedItems = groups.map(g => ({
    group: g,
    label: groupLabels[g] || g,
    items: sorted.filter(i => i.menu_group === g),
  })).filter(g => g.items.length > 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Cấu hình Menu Sidebar</CardTitle>
              <CardDescription>Ẩn/hiện, đổi tên, icon, thêm/xóa và thay đổi vị trí các mục menu</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={resetDefaults}>
                <RotateCcw className="h-4 w-4 mr-1" /> Khôi phục
              </Button>
              <Button size="sm" onClick={openAddDialog}>
                <Plus className="h-4 w-4 mr-1" /> Thêm menu
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="py-8 text-center text-muted-foreground">Đang tải...</div>
          ) : (
            <div className="space-y-6">
              {groupedItems.map(({ group, label: groupLabel, items: groupItems }) => (
                <div key={group}>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">{groupLabel}</p>
                  <div className="space-y-1">
                    {groupItems.map((item, idx) => {
                      const globalIdx = sorted.findIndex(i => i.id === item.id);
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center gap-3 p-3 rounded-lg border transition-all ${
                            item.is_visible ? "border-border bg-card" : "border-border/30 bg-muted/30 opacity-60"
                          }`}
                        >
                          <GripVertical className="h-4 w-4 text-muted-foreground/40 shrink-0" />
                          <span className="text-lg w-7 text-center shrink-0">{item.icon || "•"}</span>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm truncate">{item.label}</span>
                              {item.is_system && <Badge variant="outline" className="text-[9px] h-4 px-1">Hệ thống</Badge>}
                            </div>
                            <p className="text-[10px] text-muted-foreground font-mono truncate">{item.href}</p>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={globalIdx === 0} onClick={() => moveItem(globalIdx, "up")}>
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" disabled={globalIdx === sorted.length - 1} onClick={() => moveItem(globalIdx, "down")}>
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(item)}>
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleVisibility(item)}>
                              {item.is_visible ? <Eye className="h-3.5 w-3.5 text-green-500" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />}
                            </Button>
                            {!item.is_system && (
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => confirmDelete(item)}>
                                <Trash2 className="h-3.5 w-3.5 text-destructive" />
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Preview */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Xem trước Menu</CardTitle>
          <CardDescription>Menu sẽ hiển thị cho người dùng như bên dưới (chỉ các mục đang bật)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-w-xs bg-sidebar rounded-xl border overflow-hidden">
            <div className="p-3 border-b border-sidebar-border">
              <p className="text-xs font-bold text-sidebar-foreground/60">MENU PREVIEW</p>
            </div>
            <div className="py-1">
              {sorted.filter(i => i.is_visible).map(item => (
                <div key={item.id} className="flex items-center gap-3 px-4 py-2.5 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent transition-colors">
                  <span className="text-base w-5 text-center">{item.icon || "•"}</span>
                  <span>{item.label}</span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Edit Dialog */}
      <Dialog open={editDialog} onOpenChange={setEditDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Chỉnh sửa mục menu — {editItem?.menu_key}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tên hiển thị</Label>
              <Input value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} placeholder="VD: Trang chủ" />
            </div>
            <div className="space-y-2">
              <Label>Icon (emoji hoặc URL)</Label>
              <Input value={form.icon} onChange={e => setForm({ ...form, icon: e.target.value })} placeholder="VD: 🏠 hoặc https://..." />
              <p className="text-xs text-muted-foreground">Có thể dùng emoji hoặc URL ảnh icon</p>
            </div>
            <div className="space-y-2">
              <Label>Đường dẫn (href)</Label>
              <Input value={form.href} onChange={e => setForm({ ...form, href: e.target.value })} placeholder="/dashboard" />
              <p className="text-xs text-muted-foreground">⚠️ Thay đổi đường dẫn có thể gây lỗi nếu route không tồn tại</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialog(false)}>Hủy</Button>
            <Button onClick={saveEdit} disabled={saving || !form.label}>
              <Save className="h-4 w-4 mr-1" /> Lưu
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add New Menu Dialog */}
      <Dialog open={addDialog} onOpenChange={setAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="h-5 w-5 text-primary" /> Thêm mục menu mới
            </DialogTitle>
            <DialogDescription>Tạo mục menu mới hiển thị trên sidebar cho người dùng</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tên hiển thị <span className="text-destructive">*</span></Label>
              <Input value={addForm.label} onChange={e => setAddForm({ ...addForm, label: e.target.value })} placeholder="VD: Hướng dẫn sử dụng" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Icon (emoji)</Label>
                <Input value={addForm.icon} onChange={e => setAddForm({ ...addForm, icon: e.target.value })} placeholder="📄" />
              </div>
              <div className="space-y-2">
                <Label>Nhóm menu</Label>
                <Select value={addForm.menu_group} onValueChange={v => setAddForm({ ...addForm, menu_group: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="main">Menu chính</SelectItem>
                    <SelectItem value="extra">Tính năng</SelectItem>
                    <SelectItem value="tools">Tiện ích</SelectItem>
                    <SelectItem value="admin">Quản trị</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Đường dẫn (href) <span className="text-destructive">*</span></Label>
              <Input value={addForm.href} onChange={e => setAddForm({ ...addForm, href: e.target.value })} placeholder="/huong-dan" />
              <p className="text-xs text-muted-foreground">Có thể là link nội bộ (/path) hoặc link ngoài (https://...)</p>
            </div>
            <div className="space-y-2">
              <Label>Menu Key (tùy chọn)</Label>
              <Input value={addForm.menu_key} onChange={e => setAddForm({ ...addForm, menu_key: e.target.value })} placeholder="Tự động tạo từ tên" />
              <p className="text-[10px] text-muted-foreground">Định danh duy nhất, chỉ dùng a-z, 0-9, dấu gạch dưới. Bỏ trống để tự tạo.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddDialog(false)}>Hủy</Button>
            <Button onClick={saveNewItem} disabled={saving || !addForm.label.trim()}>
              <Plus className="h-4 w-4 mr-1" /> Thêm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={deleteDialog} onOpenChange={setDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-destructive" /> Xác nhận xóa
            </AlertDialogTitle>
            <AlertDialogDescription>
              Bạn có chắc chắn muốn xóa mục menu <strong>"{deleteItem?.label}"</strong>? Hành động này không thể hoàn tác.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={executeDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              <Trash2 className="h-4 w-4 mr-1" /> Xóa
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
import { useState, useEffect } from "react";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Sparkles, CheckCircle2, Shield, Wrench, Eye, EyeOff, Trash2, Clock, Layers } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { format } from "date-fns";
import { vi } from "date-fns/locale";

interface FeatureUpdate {
  id: string;
  version: string;
  title: string;
  description: string;
  category: string;
  icon: string;
  is_read: boolean;
  created_at: string;
  details: string[];
}

const categoryConfig: Record<string, { label: string; color: string; icon: React.ElementType }> = {
  feature: { label: "Tính năng mới", color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/20", icon: Sparkles },
  improvement: { label: "Cải thiện", color: "bg-blue-500/10 text-blue-600 border-blue-500/20", icon: Wrench },
  security: { label: "Bảo mật", color: "bg-orange-500/10 text-orange-600 border-orange-500/20", icon: Shield },
  fix: { label: "Sửa lỗi", color: "bg-red-500/10 text-red-600 border-red-500/20", icon: CheckCircle2 },
};

const defaultForm = { version: "", title: "", description: "", category: "feature", icon: "🚀", details: "" };

export default function AdminChangelog() {
  const [updates, setUpdates] = useState<FeatureUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(defaultForm);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [filter, setFilter] = useState("all");

  const fetchUpdates = async () => {
    const { data } = await (supabase as any).from("feature_updates").select("*").order("created_at", { ascending: false });
    setUpdates((data || []).map((d: any) => ({ ...d, details: Array.isArray(d.details) ? d.details : [] })));
    setLoading(false);
  };

  useEffect(() => { fetchUpdates(); }, []);

  const handleSave = async () => {
    if (!form.title.trim() || !form.version.trim()) { toast.error("Vui lòng điền đầy đủ thông tin"); return; }
    setSaving(true);
    const detailsArr = form.details.split("\n").map(s => s.trim()).filter(Boolean);
    const { error } = await (supabase as any).from("feature_updates").insert({
      version: form.version, title: form.title, description: form.description,
      category: form.category, icon: form.icon, details: detailsArr,
    });
    if (error) toast.error("Lỗi: " + error.message);
    else { toast.success("Đã thêm cập nhật"); setDialogOpen(false); setForm(defaultForm); fetchUpdates(); }
    setSaving(false);
  };

  const toggleRead = async (id: string, current: boolean) => {
    await (supabase as any).from("feature_updates").update({ is_read: !current }).eq("id", id);
    setUpdates(prev => prev.map(u => u.id === id ? { ...u, is_read: !current } : u));
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await (supabase as any).from("feature_updates").delete().eq("id", deleteId);
    setUpdates(prev => prev.filter(u => u.id !== deleteId));
    setDeleteId(null);
    toast.success("Đã xóa");
  };

  const markAllRead = async () => {
    await (supabase as any).from("feature_updates").update({ is_read: true }).eq("is_read", false);
    setUpdates(prev => prev.map(u => ({ ...u, is_read: true })));
    toast.success("Đã đánh dấu tất cả đã đọc");
  };

  const filtered = filter === "all" ? updates : filter === "unread" ? updates.filter(u => !u.is_read) : updates.filter(u => u.category === filter);
  const unreadCount = updates.filter(u => !u.is_read).length;

  // Group by version
  const grouped = filtered.reduce<Record<string, FeatureUpdate[]>>((acc, u) => {
    (acc[u.version] = acc[u.version] || []).push(u);
    return acc;
  }, {});
  const sortedVersions = Object.keys(grouped).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));

  return (
    <AdminLayout>
      <div className="space-y-6 max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Sparkles className="h-6 w-6 text-primary" />
              Cập nhật tính năng
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Theo dõi các tính năng mới và cải tiến hệ thống
              {unreadCount > 0 && <Badge variant="destructive" className="ml-2 text-[10px]">{unreadCount} mới</Badge>}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <Button variant="outline" size="sm" onClick={markAllRead}>
                <CheckCircle2 className="h-4 w-4 mr-1" /> Đọc tất cả
              </Button>
            )}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Thêm cập nhật</Button>
              </DialogTrigger>
              <DialogContent className="max-w-lg">
                <DialogHeader><DialogTitle>Thêm cập nhật tính năng</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Phiên bản</label>
                      <Input placeholder="2.6" value={form.version} onChange={e => setForm(p => ({ ...p, version: e.target.value }))} />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground">Icon</label>
                      <Input placeholder="🚀" value={form.icon} onChange={e => setForm(p => ({ ...p, icon: e.target.value }))} />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Loại</label>
                    <Select value={form.category} onValueChange={v => setForm(p => ({ ...p, category: v }))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(categoryConfig).map(([k, v]) => (
                          <SelectItem key={k} value={k}>{v.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Tiêu đề</label>
                    <Input placeholder="Tên tính năng mới" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Mô tả</label>
                    <Textarea placeholder="Mô tả ngắn gọn..." rows={2} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-muted-foreground">Chi tiết (mỗi dòng 1 mục)</label>
                    <Textarea placeholder={"Tính năng A\nTính năng B\nTính năng C"} rows={4} value={form.details} onChange={e => setForm(p => ({ ...p, details: e.target.value }))} />
                  </div>
                  <Button className="w-full" onClick={handleSave} disabled={saving}>{saving ? "Đang lưu..." : "Thêm cập nhật"}</Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Filters */}
        <div className="flex gap-2 flex-wrap">
          {[
            { key: "all", label: "Tất cả" },
            { key: "unread", label: `Chưa đọc (${unreadCount})` },
            ...Object.entries(categoryConfig).map(([k, v]) => ({ key: k, label: v.label })),
          ].map(f => (
            <Button key={f.key} variant={filter === f.key ? "default" : "outline"} size="sm" className="text-xs h-8" onClick={() => setFilter(f.key)}>
              {f.label}
            </Button>
          ))}
        </div>

        {/* Timeline */}
        {loading ? (
          <div className="text-center py-12 text-muted-foreground">Đang tải...</div>
        ) : sortedVersions.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-muted-foreground">Chưa có cập nhật nào</CardContent></Card>
        ) : (
          <div className="space-y-8">
            {sortedVersions.map(version => (
              <div key={version}>
                <div className="flex items-center gap-3 mb-4">
                  <div className="flex items-center gap-2 bg-primary/10 text-primary px-3 py-1.5 rounded-full">
                    <Layers className="h-4 w-4" />
                    <span className="font-bold text-sm">v{version}</span>
                  </div>
                  <div className="h-px flex-1 bg-border" />
                </div>
                <div className="space-y-3 ml-2 border-l-2 border-primary/20 pl-6">
                  {grouped[version].map(update => {
                    const cat = categoryConfig[update.category] || categoryConfig.feature;
                    const CatIcon = cat.icon;
                    return (
                      <Card key={update.id} className={`transition-all ${!update.is_read ? "border-primary/30 shadow-sm" : "opacity-80"}`}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 flex-1 min-w-0">
                              <span className="text-2xl shrink-0">{update.icon}</span>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-1">
                                  <h3 className="font-semibold text-sm">{update.title}</h3>
                                  {!update.is_read && <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />}
                                  <Badge variant="outline" className={`text-[10px] ${cat.color}`}>
                                    <CatIcon className="h-3 w-3 mr-1" />{cat.label}
                                  </Badge>
                                </div>
                                {update.description && <p className="text-xs text-muted-foreground mb-2">{update.description}</p>}
                                {update.details.length > 0 && (
                                  <ul className="space-y-1">
                                    {update.details.map((d, i) => (
                                      <li key={i} className="text-xs text-muted-foreground flex items-start gap-1.5">
                                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                                        <span>{d}</span>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                                <div className="flex items-center gap-1.5 mt-2 text-[10px] text-muted-foreground/60">
                                  <Clock className="h-3 w-3" />
                                  {format(new Date(update.created_at), "dd/MM/yyyy HH:mm", { locale: vi })}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => toggleRead(update.id, update.is_read)} title={update.is_read ? "Đánh dấu chưa đọc" : "Đánh dấu đã đọc"}>
                                {update.is_read ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                              </Button>
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive/60 hover:text-destructive" onClick={() => setDeleteId(update.id)}>
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xác nhận xóa</AlertDialogTitle>
            <AlertDialogDescription>Bạn có chắc muốn xóa mục cập nhật này?</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Hủy</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Xóa</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AdminLayout>
  );
}

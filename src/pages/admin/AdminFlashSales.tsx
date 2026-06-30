import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Zap, Plus, Edit, Trash2, Save, Loader2, Clock, ArrowLeft,
  Calendar, Percent, DollarSign, ShoppingCart, Tag
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const formatVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

const formatDateInput = (d: string) => {
  if (!d) return "";
  const date = new Date(d);
  return date.toISOString().slice(0, 16);
};

const formatDateDisplay = (d: string) =>
  new Date(d).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

export default function AdminFlashSales() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<any>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "", description: "", discount_type: "percent", discount_value: "",
    start_at: "", end_at: "", apply_all: false, max_uses: "0", is_active: true,
  });

  const { data: sales = [], isLoading } = useQuery({
    queryKey: ["admin-flash-sales"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("flash_sales")
        .select("*").order("created_at", { ascending: false });
      return data || [];
    },
  });

  const getStatus = (sale: any) => {
    const now = new Date();
    const start = new Date(sale.start_at);
    const end = new Date(sale.end_at);
    if (!sale.is_active) return { label: "Tắt", color: "bg-muted text-muted-foreground" };
    if (now < start) return { label: "Sắp diễn ra", color: "bg-blue-500/10 text-blue-600 border-blue-500/30" };
    if (now >= start && now <= end) return { label: "Đang diễn ra", color: "bg-green-500/10 text-green-600 border-green-500/30" };
    return { label: "Đã kết thúc", color: "bg-muted text-muted-foreground" };
  };

  const openEditor = (sale?: any) => {
    if (sale) {
      setForm({
        name: sale.name, description: sale.description || "",
        discount_type: sale.discount_type, discount_value: String(sale.discount_value),
        start_at: formatDateInput(sale.start_at), end_at: formatDateInput(sale.end_at),
        apply_all: sale.apply_all, max_uses: String(sale.max_uses || 0),
        is_active: sale.is_active,
      });
      setEditing(sale);
    } else {
      setForm({
        name: "", description: "", discount_type: "percent", discount_value: "",
        start_at: "", end_at: "", apply_all: true, max_uses: "0", is_active: true,
      });
      setEditing({ isNew: true });
    }
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.start_at || !form.end_at || !form.discount_value) {
      toast({ title: "Vui lòng điền đầy đủ thông tin", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name, description: form.description,
        discount_type: form.discount_type, discount_value: parseFloat(form.discount_value),
        start_at: new Date(form.start_at).toISOString(),
        end_at: new Date(form.end_at).toISOString(),
        apply_all: form.apply_all, max_uses: parseInt(form.max_uses) || 0,
        is_active: form.is_active,
      };

      if (editing?.isNew) {
        const { error } = await (supabase as any).from("flash_sales").insert(payload);
        if (error) throw error;
        toast({ title: "Tạo Flash Sale thành công!" });
      } else {
        const { error } = await (supabase as any).from("flash_sales").update(payload).eq("id", editing.id);
        if (error) throw error;
        toast({ title: "Cập nhật Flash Sale thành công!" });
      }
      queryClient.invalidateQueries({ queryKey: ["admin-flash-sales"] });
      setEditing(null);
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await (supabase as any).from("flash_sales").delete().eq("id", deleteId);
    toast({ title: "Đã xóa Flash Sale" });
    setDeleteId(null);
    queryClient.invalidateQueries({ queryKey: ["admin-flash-sales"] });
  };

  const toggleActive = async (id: string, active: boolean) => {
    await (supabase as any).from("flash_sales").update({ is_active: active }).eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["admin-flash-sales"] });
  };

  // Editor view
  if (editing) {
    return (
      <AdminLayout>
        <div className="space-y-4 max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setEditing(null)}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-xl font-bold">{editing.isNew ? "Tạo Flash Sale" : "Sửa Flash Sale"}</h1>
          </div>

          <Card>
            <CardContent className="p-4 sm:p-6 space-y-4">
              <div>
                <label className="text-sm font-medium mb-1 block">Tên chiến dịch *</label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="VD: Flash Sale cuối tuần" />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Mô tả</label>
                <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Mô tả ngắn..." rows={2} />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1 block">Loại giảm giá</label>
                  <Select value={form.discount_type} onValueChange={(v) => setForm({ ...form, discount_type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="percent">Phần trăm (%)</SelectItem>
                      <SelectItem value="fixed">Số tiền cố định (VND)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">
                    Giá trị giảm {form.discount_type === "percent" ? "(%)" : "(VND)"} *
                  </label>
                  <Input
                    type="number"
                    value={form.discount_value}
                    onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                    placeholder={form.discount_type === "percent" ? "10" : "5000"}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium mb-1 block">Bắt đầu *</label>
                  <Input type="datetime-local" value={form.start_at} onChange={(e) => setForm({ ...form, start_at: e.target.value })} />
                </div>
                <div>
                  <label className="text-sm font-medium mb-1 block">Kết thúc *</label>
                  <Input type="datetime-local" value={form.end_at} onChange={(e) => setForm({ ...form, end_at: e.target.value })} />
                </div>
              </div>

              <div>
                <label className="text-sm font-medium mb-1 block">Giới hạn lượt sử dụng (0 = không giới hạn)</label>
                <Input type="number" value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })} />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
                <div>
                  <p className="text-sm font-medium">Áp dụng cho tất cả dịch vụ</p>
                  <p className="text-xs text-muted-foreground">Giảm giá sẽ áp dụng cho mọi dịch vụ trên hệ thống</p>
                </div>
                <Switch checked={form.apply_all} onCheckedChange={(v) => setForm({ ...form, apply_all: v })} />
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50 border">
                <div>
                  <p className="text-sm font-medium">Kích hoạt</p>
                  <p className="text-xs text-muted-foreground">Flash Sale sẽ hiển thị khi đến thời gian bắt đầu</p>
                </div>
                <Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />
              </div>

              <Button onClick={handleSave} disabled={saving} className="w-full gap-2">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Lưu Flash Sale
              </Button>
            </CardContent>
          </Card>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" /> Flash Sale & Khuyến mãi
          </h1>
          <Button onClick={() => openEditor()} className="gap-2">
            <Plus className="h-4 w-4" /> Tạo Flash Sale
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold">{sales.length}</p>
              <p className="text-xs text-muted-foreground">Tổng chiến dịch</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold text-green-600">
                {sales.filter((s: any) => {
                  const now = new Date();
                  return s.is_active && new Date(s.start_at) <= now && new Date(s.end_at) >= now;
                }).length}
              </p>
              <p className="text-xs text-muted-foreground">Đang diễn ra</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold text-blue-600">
                {sales.filter((s: any) => s.is_active && new Date(s.start_at) > new Date()).length}
              </p>
              <p className="text-xs text-muted-foreground">Sắp diễn ra</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold text-muted-foreground">
                {sales.reduce((sum: number, s: any) => sum + (s.used_count || 0), 0)}
              </p>
              <p className="text-xs text-muted-foreground">Tổng lượt dùng</p>
            </CardContent>
          </Card>
        </div>

        {/* List */}
        {isLoading ? (
          <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : sales.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Zap className="h-10 w-10 mx-auto mb-3 opacity-30" />
            <p>Chưa có Flash Sale nào</p>
          </div>
        ) : (
          <div className="space-y-2">
            {sales.map((sale: any) => {
              const status = getStatus(sale);
              return (
                <Card key={sale.id} className="overflow-hidden">
                  <CardContent className="p-3 sm:p-4">
                    <div className="flex items-start gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <Zap className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3 className="font-semibold text-sm">{sale.name}</h3>
                          <Badge variant="outline" className={`text-[10px] ${status.color}`}>{status.label}</Badge>
                        </div>
                        {sale.description && (
                          <p className="text-xs text-muted-foreground mb-2 line-clamp-1">{sale.description}</p>
                        )}
                        <div className="flex items-center gap-3 flex-wrap text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            {sale.discount_type === "percent" ? <Percent className="h-3 w-3" /> : <DollarSign className="h-3 w-3" />}
                            Giảm {sale.discount_type === "percent" ? `${sale.discount_value}%` : formatVND(sale.discount_value)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {formatDateDisplay(sale.start_at)} → {formatDateDisplay(sale.end_at)}
                          </span>
                          <span className="flex items-center gap-1">
                            <ShoppingCart className="h-3 w-3" />
                            {sale.used_count}/{sale.max_uses || "∞"} lượt
                          </span>
                          {sale.apply_all && (
                            <Badge variant="secondary" className="text-[10px]">Tất cả DV</Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Switch
                          checked={sale.is_active}
                          onCheckedChange={(v) => toggleActive(sale.id, v)}
                        />
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditor(sale)}>
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(sale.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Xóa Flash Sale?</AlertDialogTitle>
              <AlertDialogDescription>Chiến dịch sẽ bị xóa vĩnh viễn.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Hủy</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">Xóa</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AdminLayout>
  );
}

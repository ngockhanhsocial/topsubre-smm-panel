import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Gift, Plus, Edit, Trash2, Percent } from "lucide-react";
import SweetAlert from "@/components/SweetAlert";

const formatVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

export default function AdminPromotions() {
  const { toast } = useToast();
  const [promos, setPromos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [form, setForm] = useState({ name: "", min_amount: "", bonus_percent: "", is_active: true, sort_order: "0" });
  const [alert, setAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });

  useEffect(() => { fetchPromos(); }, []);

  const fetchPromos = async () => {
    setLoading(true);
    const { data } = await supabase.from("promotions").select("*").order("sort_order");
    setPromos(data || []);
    setLoading(false);
  };

  const openDialog = (p?: any) => {
    setEditItem(p || null);
    setForm({
      name: p?.name || "",
      min_amount: String(p?.min_amount || ""),
      bonus_percent: String(p?.bonus_percent || ""),
      is_active: p?.is_active ?? true,
      sort_order: String(p?.sort_order || 0),
    });
    setDialog(true);
  };

  const save = async () => {
    const payload = {
      name: form.name,
      min_amount: parseFloat(form.min_amount) || 0,
      bonus_percent: parseFloat(form.bonus_percent) || 0,
      is_active: form.is_active,
      sort_order: parseInt(form.sort_order) || 0,
    };
    const { error } = editItem
      ? await supabase.from("promotions").update(payload).eq("id", editItem.id)
      : await supabase.from("promotions").insert(payload);
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
      return;
    }
    setAlert({ open: true, type: "success", title: editItem ? "Đã cập nhật" : "Đã thêm khuyến mãi", description: `Mốc "${form.name}" đã được lưu thành công` });
    setDialog(false);
    fetchPromos();
  };

  const remove = async (id: string) => {
    await supabase.from("promotions").delete().eq("id", id);
    setAlert({ open: true, type: "success", title: "Đã xóa", description: "Mốc khuyến mãi đã được xóa" });
    fetchPromos();
  };

  return (
    <AdminLayout>
      <SweetAlert open={alert.open} type={alert.type} title={alert.title} description={alert.description} onClose={() => setAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10"><Gift className="h-5 w-5 text-primary" /></div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Khuyến mãi nạp tiền</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">Quản lý mốc thưởng khi nạp tiền</p>
            </div>
          </div>
          <Button onClick={() => openDialog()}><Plus className="h-4 w-4 mr-2" />Thêm mốc</Button>
        </div>

        <Card>
          <CardContent className="p-0">
            <div className="space-y-2 p-3 md:hidden">
              {promos.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <Gift className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p>Chưa có mốc khuyến mãi</p>
                </div>
              ) : promos.map(p => (
                <div key={p.id} className="p-3 rounded-lg border border-border/50">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-sm">{p.name}</span>
                    {p.is_active ? <Badge>Hoạt động</Badge> : <Badge variant="secondary">Tắt</Badge>}
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Nạp từ {formatVND(p.min_amount)}</span>
                    <span className="text-primary font-bold">+{p.bonus_percent}%</span>
                  </div>
                  <div className="flex gap-1 mt-2 justify-end">
                    <Button size="sm" variant="ghost" className="h-7" onClick={() => openDialog(p)}><Edit className="h-3 w-3" /></Button>
                    <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => remove(p.id)}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                </div>
              ))}
            </div>
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tên</TableHead>
                    <TableHead>Nạp tối thiểu</TableHead>
                    <TableHead>Bonus %</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Thứ tự</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {promos.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Chưa có mốc khuyến mãi</TableCell></TableRow>
                  ) : promos.map(p => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>{formatVND(p.min_amount)}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="gap-1">
                          <Percent className="h-3 w-3" />{p.bonus_percent}%
                        </Badge>
                      </TableCell>
                      <TableCell>{p.is_active ? <Badge>Hoạt động</Badge> : <Badge variant="secondary">Tắt</Badge>}</TableCell>
                      <TableCell>{p.sort_order}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openDialog(p)}><Edit className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        {promos.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Xem trước (hiển thị cho user)</CardTitle>
              <CardDescription>Các mốc thưởng sẽ hiện trên trang nạp tiền</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {promos.filter(p => p.is_active).map(p => (
                  <div key={p.id} className="p-3 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 text-center">
                    <p className="text-xs text-muted-foreground mb-1">Nạp từ</p>
                    <p className="font-bold text-sm">{formatVND(p.min_amount)}</p>
                    <p className="text-primary font-bold text-lg">+{p.bonus_percent}%</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editItem ? "Sửa mốc khuyến mãi" : "Thêm mốc khuyến mãi"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tên mốc</Label>
              <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="VD: Nạp 500k tặng 10%" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nạp tối thiểu (VND)</Label>
                <Input type="number" value={form.min_amount} onChange={e => setForm({ ...form, min_amount: e.target.value })} placeholder="500000" />
              </div>
              <div className="space-y-2">
                <Label>Bonus %</Label>
                <Input type="number" value={form.bonus_percent} onChange={e => setForm({ ...form, bonus_percent: e.target.value })} placeholder="10" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Switch checked={form.is_active} onCheckedChange={v => setForm({ ...form, is_active: v })} />
                <Label>Kích hoạt</Label>
              </div>
              <div className="space-y-2">
                <Label>Thứ tự</Label>
                <Input type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Hủy</Button>
            <Button onClick={save} disabled={!form.name || !form.min_amount || !form.bonus_percent}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

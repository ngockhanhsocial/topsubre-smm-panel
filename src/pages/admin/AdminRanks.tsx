import { useEffect, useState } from "react";
import { safeHtml } from "@/lib/sanitize";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { Crown, Plus, Edit, Trash2, Save } from "lucide-react";
import RichTextEditor from "@/components/RichTextEditor";
import SweetAlert from "@/components/SweetAlert";

const formatVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

export default function AdminRanks() {
  const { toast } = useToast();
  const [ranks, setRanks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editRank, setEditRank] = useState<any | null>(null);
  const [form, setForm] = useState({
    name: "", min_deposit: "0", discount_percent: "0", icon: "", color: "#3b82f6", description: "", sort_order: "0", is_active: true,
  });
  const [alert, setAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });

  useEffect(() => { fetchRanks(); }, []);

  const fetchRanks = async () => {
    setLoading(true);
    const { data } = await supabase.from("ranks").select("*").order("sort_order");
    setRanks(data || []);
    setLoading(false);
  };

  const openDialog = (r?: any) => {
    setEditRank(r || null);
    setForm({
      name: r?.name || "", min_deposit: String(r?.min_deposit || 0), discount_percent: String(r?.discount_percent || 0),
      icon: r?.icon || "", color: r?.color || "#3b82f6", description: r?.description || "",
      sort_order: String(r?.sort_order || 0), is_active: r?.is_active ?? true,
    });
    setDialogOpen(true);
  };

  const saveRank = async () => {
    const payload = {
      name: form.name, min_deposit: parseFloat(form.min_deposit) || 0, discount_percent: parseFloat(form.discount_percent) || 0,
      icon: form.icon, color: form.color, description: form.description,
      sort_order: parseInt(form.sort_order) || 0, is_active: form.is_active,
    };
    const { error } = editRank
      ? await supabase.from("ranks").update(payload).eq("id", editRank.id)
      : await supabase.from("ranks").insert(payload);
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
      return;
    }
    setAlert({ open: true, type: "success", title: editRank ? "Đã cập nhật" : "Đã thêm cấp bậc", description: `Cấp bậc "${form.name}" đã được lưu` });
    setDialogOpen(false);
    fetchRanks();
  };

  const deleteRank = async (id: string) => {
    const { error } = await supabase.from("ranks").delete().eq("id", id);
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
      return;
    }
    setAlert({ open: true, type: "success", title: "Đã xóa", description: "Cấp bậc đã được xóa thành công" });
    fetchRanks();
  };

  return (
    <AdminLayout>
      <SweetAlert open={alert.open} type={alert.type} title={alert.title} description={alert.description} onClose={() => setAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-4 sm:space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10"><Crown className="h-5 w-5 text-primary" /></div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Quản lý cấp bậc</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">Tự động nâng cấp dựa trên tổng nạp tiền tích lũy</p>
            </div>
          </div>
          <Button onClick={() => openDialog()} className="gap-2"><Plus className="h-4 w-4" /> Thêm cấp bậc</Button>
        </div>

        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-4">
            <p className="text-sm text-muted-foreground">
              <strong>Cách hoạt động:</strong> Hệ thống tự động xác định cấp bậc người dùng dựa trên <strong>tổng số tiền nạp tích lũy</strong>. Cấp bậc cao hơn có thể được giảm giá dịch vụ (%).
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">TT</TableHead>
                  <TableHead>Tên cấp bậc</TableHead>
                  <TableHead>Nạp tối thiểu</TableHead>
                  <TableHead>Giảm giá</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead>Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ranks.length === 0 ? (
                  <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Chưa có cấp bậc nào</TableCell></TableRow>
                ) : ranks.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-center">{r.sort_order}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{r.icon}</span>
                        <div>
                          <p className="font-medium" style={{ color: r.color }}>{r.name}</p>
                          {r.description && <p className="text-xs text-muted-foreground line-clamp-1" dangerouslySetInnerHTML={safeHtml(r.description)} />}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">{formatVND(r.min_deposit)}</TableCell>
                    <TableCell><Badge variant={r.discount_percent > 0 ? "default" : "secondary"}>{r.discount_percent}%</Badge></TableCell>
                    <TableCell>{r.is_active ? <Badge>Hoạt động</Badge> : <Badge variant="secondary">Tắt</Badge>}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" onClick={() => openDialog(r)}><Edit className="h-4 w-4" /></Button>
                        <Button variant="ghost" size="icon" onClick={() => deleteRank(r.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editRank ? "Sửa cấp bậc" : "Thêm cấp bậc"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Tên cấp bậc</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Đại lý" /></div>
              <div className="space-y-2"><Label>Icon (emoji)</Label><Input value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} placeholder="🥉" /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2"><Label>Nạp tối thiểu (VND)</Label><Input type="number" value={form.min_deposit} onChange={(e) => setForm({ ...form, min_deposit: e.target.value })} /></div>
              <div className="space-y-2"><Label>Giảm giá (%)</Label><Input type="number" value={form.discount_percent} onChange={(e) => setForm({ ...form, discount_percent: e.target.value })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Màu sắc</Label>
                <div className="flex gap-2">
                  <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-10 w-12 rounded cursor-pointer" />
                  <Input value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="flex-1" />
                </div>
              </div>
              <div className="space-y-2"><Label>Thứ tự</Label><Input type="number" value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} /></div>
            </div>
            <div className="space-y-2">
              <Label>Ghi chú / Mô tả (rich text)</Label>
              <RichTextEditor value={form.description} onChange={(v) => setForm({ ...form, description: v })} placeholder="Mô tả quyền lợi cấp bậc..." minHeight="100px" />
            </div>
            <div className="flex items-center gap-2"><Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} /><Label>Kích hoạt</Label></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Hủy</Button>
            <Button onClick={saveRank} disabled={!form.name}><Save className="h-4 w-4 mr-2" />Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

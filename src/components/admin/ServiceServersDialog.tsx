import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2, Server, Star, Save, RefreshCw } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

type Provider = { id: string; name: string };
type ServerRow = {
  id?: string;
  service_id: string;
  server_no: number;
  name: string;
  provider_id: string | null;
  provider_service_id: string;
  price_per_1000: number;
  cost_price: number;
  markup_percent: number;
  min_quantity: number;
  max_quantity: number;
  status: "active" | "slow" | "paused" | "maintenance";
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
  note: string;
  _dirty?: boolean;
  _new?: boolean;
};

const STATUS_OPTS: { value: ServerRow["status"]; label: string; color: string }[] = [
  { value: "active", label: "Hoạt động", color: "bg-emerald-500" },
  { value: "slow", label: "Chậm", color: "bg-amber-500" },
  { value: "paused", label: "Tạm dừng", color: "bg-gray-500" },
  { value: "maintenance", label: "Bảo trì", color: "bg-red-500" },
];

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  service: { id: string; name: string; price_per_1000?: number; min_quantity?: number; max_quantity?: number } | null;
  providers: Provider[];
  onChanged?: () => void;
}

export default function ServiceServersDialog({ open, onOpenChange, service, providers, onChanged }: Props) {
  const { toast } = useToast();
  const [rows, setRows] = useState<ServerRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Normalize a raw DB row into a fully-defined ServerRow.
  // Guarantees every controlled-input field is a safe string/number/boolean — never null/undefined —
  // to avoid React controlled/uncontrolled input warnings.
  const normalizeRow = (r: any, costMap?: Map<string, number>): ServerRow => {
    const serverNo = Number(r?.server_no) || 1;
    return {
      id: r?.id,
      service_id: r?.service_id ?? service?.id ?? "",
      server_no: serverNo,
      name: r?.name == null ? `Server ${serverNo}` : String(r.name),
      provider_id: r?.provider_id ?? null,
      provider_service_id: r?.provider_service_id ?? "",
      price_per_1000: Number(r?.price_per_1000) || 0,
      cost_price: costMap && r?.id ? (costMap.get(r.id) ?? 0) : (Number(r?.cost_price) || 0),
      markup_percent: Number(r?.markup_percent) || 0,
      min_quantity: Number(r?.min_quantity) || 0,
      max_quantity: Number(r?.max_quantity) || 0,
      status: (r?.status ?? "active") as ServerRow["status"],
      is_default: !!r?.is_default,
      is_active: r?.is_active ?? true,
      sort_order: Number(r?.sort_order) || serverNo,
      note: r?.note ?? "",
      _dirty: !!r?._dirty,
      _new: !!r?._new,
    };
  };


  const load = useCallback(async () => {
    if (!service) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("service_servers")
        .select("id, service_id, server_no, name, provider_id, provider_service_id, price_per_1000, markup_percent, min_quantity, max_quantity, status, is_default, is_active, sort_order, note, created_at, updated_at")
        .eq("service_id", service.id)
        .order("server_no");
      
      if (error) {
        toast({ 
          title: "Lỗi tải máy chủ", 
          description: error.message, 
          variant: "destructive" 
        });
        setRows([]);
      } else {
        // Merge cost_price from admin RPC
        const { data: costs } = await supabase.rpc("admin_get_service_servers_cost");
        const costMap = new Map<string, number>((costs || []).map((c: any) => [c.id, Number(c.cost_price) || 0]));
        setRows(((data as any[]) || []).map((r) => normalizeRow(r, costMap)));
      }
    } catch (err: any) {
      toast({ 
        title: "Lỗi kết nối", 
        description: err?.message || "Không xác định", 
        variant: "destructive" 
      });
    } finally {
      setLoading(false);
    }
  }, [service, toast]);

  useEffect(() => {
    if (open && service) load();
  }, [open, service, load]);

  const addRow = () => {
    if (!service) return;
    const nextNo = (rows.reduce((m, r) => Math.max(m, r.server_no), 0) || 0) + 1;
    const r: ServerRow = {
      service_id: service.id,
      server_no: nextNo,
      name: `Server ${nextNo}`,
      provider_id: null,
      provider_service_id: "",
      price_per_1000: Number(service.price_per_1000 || 0),
      cost_price: 0,
      markup_percent: 0,
      min_quantity: Number(service.min_quantity || 10),
      max_quantity: Number(service.max_quantity || 100000),
      status: "active",
      is_default: rows.length === 0,
      is_active: true,
      sort_order: nextNo,
      note: "",
      _dirty: true,
      _new: true,
    };
    setRows((p) => [...p, r]);
  };

  const updateRow = (idx: number, patch: Partial<ServerRow>) => {
    setRows((p) => p.map((r, i) => {
      if (i !== idx) return r;
      const merged: any = { ...r, ...patch };
      // Re-normalize so any null/undefined coming from a patch doesn't flip controlled→uncontrolled
      const norm = normalizeRow(merged);
      norm._dirty = true;
      norm._new = r._new;
      norm.id = r.id;
      return norm;
    }));
  };


  const removeRow = async (idx: number) => {
    const r = rows[idx];
    if (r.id) {
      if (!confirm(`Xóa "${r.name}"?`)) return;
      try {
        await supabase.from("service_servers").delete().eq("id", r.id);
        toast({ title: "Đã xóa" });
      } catch (err: any) {
        toast({ 
          title: "Lỗi xóa", 
          description: err?.message, 
          variant: "destructive" 
        });
        return;
      }
    }
    setRows((p) => p.filter((_, i) => i !== idx));
    onChanged?.();
  };

  const setDefault = (idx: number) => {
    setRows((p) => p.map((r, i) => ({ ...r, is_default: i === idx, _dirty: true })));
  };

  const validateRows = (): boolean => {
    const seen = new Set<number>();
    
    // Check for duplicate server_no
    for (const r of rows) {
      if (seen.has(r.server_no)) {
        toast({ 
          title: "Trùng số thứ tự", 
          description: `Có 2 server cùng số ${r.server_no}. Vui lòng đổi.`, 
          variant: "destructive" 
        });
        return false;
      }
      seen.add(r.server_no);
    }
    
    // Check for required fields
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      if (!r.name || r.name.trim() === "") {
        toast({ 
          title: "Tên server trống", 
          description: `Server ${r.server_no} cần có tên.`, 
          variant: "destructive" 
        });
        return false;
      }
      
      // If provider is selected, provider_service_id must be set
      if (r.provider_id && (!r.provider_service_id || r.provider_service_id.trim() === "")) {
        toast({ 
          title: "Mã dịch vụ NCC trống", 
          description: `Server ${r.server_no} có chọn NCC nhưng thiếu mã dịch vụ.`, 
          variant: "destructive" 
        });
        return false;
      }
      
      if (r.price_per_1000 < 0 || r.cost_price < 0) {
        toast({ 
          title: "Giá không hợp lệ", 
          description: `Server ${r.server_no} có giá âm.`, 
          variant: "destructive" 
        });
        return false;
      }
      
      if (r.min_quantity < 0 || r.max_quantity < 0 || r.min_quantity > r.max_quantity) {
        toast({ 
          title: "Số lượng không hợp lệ", 
          description: `Server ${r.server_no} có min > max hoặc giá trị âm.`, 
          variant: "destructive" 
        });
        return false;
      }
    }
    
    // Ensure exactly 1 default if any rows
    if (rows.length > 0 && !rows.some(r => r.is_default)) {
      setRows(p => p.map((r, i) => ({ ...r, is_default: i === 0, _dirty: true })));
    }
    
    return true;
  };

  const saveAll = async () => {
    if (!service) return;
    
    if (!validateRows()) return;

    setSaving(true);
    let okCount = 0, failCount = 0;
    let firstError: string | null = null;
    
    try {
      const dirty = rows.filter((r) => r._dirty);
      if (dirty.length === 0) {
        toast({ title: "Không có thay đổi" });
        setSaving(false);
        return;
      }
      
      for (const r of dirty) {
        const payload: any = {
          service_id: r.service_id,
          server_no: r.server_no,
          name: (r.name || `Server ${r.server_no}`).trim(),
          provider_id: r.provider_id || null,
          // Gửi null thay vì empty string khi không có mã NCC — tránh lỗi constraint DB
          provider_service_id: (r.provider_service_id || "").trim() || null,
          price_per_1000: Math.max(0, Number(r.price_per_1000) || 0),
          cost_price: Math.max(0, Number(r.cost_price) || 0),
          markup_percent: Math.max(0, Number(r.markup_percent) || 0),
          min_quantity: Math.max(0, Number(r.min_quantity) || 10),
          max_quantity: Math.max(0, Number(r.max_quantity) || 100000),
          status: r.status,
          is_default: r.is_default,
          is_active: r.is_active,
          sort_order: r.sort_order,
          // Gửi null thay vì empty string cho note
          note: (r.note || "").trim() || null,
        };
        
        try {
          const { error } = r.id
            ? await supabase.from("service_servers").update(payload).eq("id", r.id)
            : await supabase.from("service_servers").insert(payload);
          
          if (error) {
            failCount++;
            if (!firstError) firstError = error.message;
            console.error("[ServiceServers] save error", error, payload);
          } else {
            okCount++;
          }
        } catch (e: any) {
          failCount++;
          if (!firstError) firstError = e?.message;
          console.error("[ServiceServers] save exception", e);
        }
      }
      
      if (failCount > 0) {
        toast({ 
          title: `Lưu thất bại ${failCount}/${dirty.length}`, 
          description: firstError || "Vui lòng kiểm tra dữ liệu.", 
          variant: "destructive" 
        });
      } else {
        toast({ 
          title: "Đã lưu", 
          description: `${okCount} máy chủ đã cập nhật.` 
        });
      }
      
      await load();
      onChanged?.();
    } catch (e: any) {
      toast({ 
        title: "Lỗi", 
        description: e?.message || "Không xác định", 
        variant: "destructive" 
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Server className="h-5 w-5 text-primary" />
            Quản lý Máy chủ — {service?.name}
          </DialogTitle>
          <DialogDescription>
            Cấu hình nhiều server cho cùng 1 dịch vụ. Người dùng sẽ chọn server khi đặt hàng. Server mặc định dùng khi user không chọn.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Badge variant="secondary">{rows.length} server</Badge>
            {loading && <span className="flex items-center gap-1"><RefreshCw className="h-3 w-3 animate-spin" />Đang tải…</span>}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={load} disabled={loading}>
              <RefreshCw className="h-3.5 w-3.5 mr-1" />Tải lại
            </Button>
            <Button size="sm" onClick={addRow}>
              <Plus className="h-3.5 w-3.5 mr-1" />Thêm Server
            </Button>
          </div>
        </div>

        <div className="space-y-3 mt-2">
          {rows.length === 0 && !loading && (
            <Card className="p-8 text-center text-sm text-muted-foreground border-dashed">
              <Server className="h-8 w-8 mx-auto mb-2 opacity-50" />
              Chưa có server nào. Nhấn <b>Thêm Server</b> để tạo Server 1.
            </Card>
          )}
          {rows.map((r, idx) => (
            <Card key={r.id || `new-${idx}`} className="p-3 sm:p-4 border-l-4" style={{ borderLeftColor: r.is_default ? "hsl(var(--primary))" : "hsl(var(--border))" }}>
              <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                <div className="flex items-center gap-2">
                  <Badge variant={r.is_default ? "default" : "outline"} className="gap-1">
                    {r.is_default && <Star className="h-3 w-3" />}
                    Server {r.server_no}
                  </Badge>
                  <span className="font-medium text-sm">{r.name || `Server ${r.server_no}`}</span>
                  <span className={`inline-block w-2 h-2 rounded-full ${STATUS_OPTS.find(s => s.value === r.status)?.color}`} />
                  <span className="text-xs text-muted-foreground">{STATUS_OPTS.find(s => s.value === r.status)?.label}</span>
                  {r._dirty && <Badge variant="secondary" className="text-[10px]">chưa lưu</Badge>}
                </div>
                <div className="flex items-center gap-1">
                  {!r.is_default && (
                    <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setDefault(idx)}>
                      <Star className="h-3.5 w-3.5 mr-1" />Đặt mặc định
                    </Button>
                  )}
                  <Switch checked={r.is_active} onCheckedChange={(v) => updateRow(idx, { is_active: v })} />
                  <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeRow(idx)}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="col-span-2 md:col-span-1">
                  <Label className="text-xs">Tên hiển thị <span className="text-red-500">*</span></Label>
                  <Input 
                    value={r.name} 
                    onChange={(e) => updateRow(idx, { name: e.target.value })} 
                    placeholder="Vd: Server VN - Nhanh" 
                    className="h-9" 
                  />
                </div>
                <div>
                  <Label className="text-xs">Số thứ tự</Label>
                  <Input 
                    type="number" 
                    value={r.server_no} 
                    onChange={(e) => updateRow(idx, { server_no: parseInt(e.target.value) || 1, sort_order: parseInt(e.target.value) || 1 })} 
                    className="h-9" 
                  />
                </div>
                <div>
                  <Label className="text-xs">Trạng thái</Label>
                  <Select value={r.status} onValueChange={(v) => updateRow(idx, { status: v as ServerRow["status"] })}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {STATUS_OPTS.map(s => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Nhà cung cấp API</Label>
                  <Select value={r.provider_id || "none"} onValueChange={(v) => updateRow(idx, { provider_id: v === "none" ? null : v })}>
                    <SelectTrigger className="h-9"><SelectValue placeholder="Không" /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">— Thủ công —</SelectItem>
                      {providers.map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-xs">Mã DV NCC {r.provider_id && <span className="text-red-500">*</span>}</Label>
                  <Input 
                    value={r.provider_service_id} 
                    onChange={(e) => updateRow(idx, { provider_service_id: e.target.value })} 
                    placeholder="Vd: 1234" 
                    className="h-9" 
                    disabled={!r.provider_id}
                  />
                </div>
                <div>
                  <Label className="text-xs">Giá bán /1000 (₫)</Label>
                  <Input 
                    type="number" 
                    value={r.price_per_1000} 
                    onChange={(e) => updateRow(idx, { price_per_1000: parseFloat(e.target.value) || 0 })} 
                    className="h-9" 
                    min="0"
                  />
                </div>
                <div>
                  <Label className="text-xs">Giá vốn /1000 (₫)</Label>
                  <Input 
                    type="number" 
                    value={r.cost_price} 
                    onChange={(e) => updateRow(idx, { cost_price: parseFloat(e.target.value) || 0 })} 
                    className="h-9" 
                    min="0"
                  />
                </div>
                <div>
                  <Label className="text-xs">Markup % (auto sync)</Label>
                  <Input 
                    type="number" 
                    value={r.markup_percent} 
                    onChange={(e) => updateRow(idx, { markup_percent: parseFloat(e.target.value) || 0 })} 
                    className="h-9" 
                    min="0"
                  />
                </div>
                <div>
                  <Label className="text-xs">Min</Label>
                  <Input 
                    type="number" 
                    value={r.min_quantity} 
                    onChange={(e) => updateRow(idx, { min_quantity: parseInt(e.target.value) || 0 })} 
                    className="h-9" 
                    min="0"
                  />
                </div>
                <div>
                  <Label className="text-xs">Max</Label>
                  <Input 
                    type="number" 
                    value={r.max_quantity} 
                    onChange={(e) => updateRow(idx, { max_quantity: parseInt(e.target.value) || 0 })} 
                    className="h-9" 
                    min="0"
                  />
                </div>
                <div className="col-span-2 md:col-span-2">
                  <Label className="text-xs">Ghi chú</Label>
                  <Input 
                    value={r.note} 
                    onChange={(e) => updateRow(idx, { note: e.target.value })} 
                    placeholder="Vd: Tốc độ 1k/giờ, bảo hành 30 ngày" 
                    className="h-9" 
                  />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <DialogFooter className="mt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Đóng</Button>
          <Button onClick={saveAll} disabled={saving || !rows.some(r => r._dirty)}>
            <Save className="h-4 w-4 mr-1" />
            {saving ? "Đang lưu..." : "Lưu tất cả"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

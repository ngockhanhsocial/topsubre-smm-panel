import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Activity, Plus, Edit, Trash2, CheckCircle, AlertTriangle, XCircle, Clock, RefreshCw } from "lucide-react";
import SweetAlert from "@/components/SweetAlert";

const formatDate = (d: string) => new Date(d).toLocaleString("vi-VN");

const statusOptions = [
  { value: "operational", label: "Hoạt động", color: "text-green-500" },
  { value: "degraded", label: "Giảm hiệu suất", color: "text-yellow-500" },
  { value: "partial_outage", label: "Gián đoạn một phần", color: "text-orange-500" },
  { value: "major_outage", label: "Gián đoạn nghiêm trọng", color: "text-red-500" },
  { value: "maintenance", label: "Bảo trì", color: "text-blue-500" },
];

const incidentSeverityOptions = [
  { value: "minor", label: "Nhỏ" },
  { value: "major", label: "Lớn" },
  { value: "critical", label: "Nghiêm trọng" },
];

const incidentStatusOptions = [
  { value: "investigating", label: "Đang điều tra" },
  { value: "identified", label: "Đã xác định" },
  { value: "monitoring", label: "Đang theo dõi" },
  { value: "resolved", label: "Đã giải quyết" },
];

const statusIcon = (s: string) => {
  if (s === "operational") return <CheckCircle className="h-4 w-4 text-green-500" />;
  if (s === "major_outage") return <XCircle className="h-4 w-4 text-red-500" />;
  if (s === "maintenance") return <Clock className="h-4 w-4 text-blue-500" />;
  return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
};

export default function AdminStatusPage() {
  const { toast } = useToast();
  const [services, setServices] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Service dialog
  const [svcDialog, setSvcDialog] = useState(false);
  const [editSvc, setEditSvc] = useState<any>(null);
  const [svcForm, setSvcForm] = useState({ service_name: "", status: "operational", description: "" });

  // Incident dialog
  const [incDialog, setIncDialog] = useState(false);
  const [editInc, setEditInc] = useState<any>(null);
  const [incForm, setIncForm] = useState({ title: "", description: "", severity: "minor", status: "investigating", affected_service: "" });

  const [alert, setAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [sRes, iRes] = await Promise.all([
      (supabase as any).from("system_status").select("*").order("created_at"),
      (supabase as any).from("system_incidents").select("*").order("created_at", { ascending: false }),
    ]);
    setServices(sRes.data || []);
    setIncidents(iRes.data || []);
    setLoading(false);
  };

  // Service CRUD
  const openSvcDialog = (s?: any) => {
    setEditSvc(s || null);
    setSvcForm({
      service_name: s?.service_name || "",
      status: s?.status || "operational",
      description: s?.description || "",
    });
    setSvcDialog(true);
  };

  const saveSvc = async () => {
    const payload = { service_name: svcForm.service_name, status: svcForm.status, description: svcForm.description };
    const { error } = editSvc
      ? await (supabase as any).from("system_status").update(payload).eq("id", editSvc.id)
      : await (supabase as any).from("system_status").insert(payload);
    if (error) { setAlert({ open: true, type: "error", title: "Lỗi", description: error.message }); return; }
    setAlert({ open: true, type: "success", title: "Thành công", description: editSvc ? "Đã cập nhật trạng thái" : "Đã thêm dịch vụ" });
    setSvcDialog(false);
    fetchAll();
  };

  const deleteSvc = async (id: string) => {
    await (supabase as any).from("system_status").delete().eq("id", id);
    toast({ title: "Đã xóa" });
    fetchAll();
  };

  // Incident CRUD
  const openIncDialog = (inc?: any) => {
    setEditInc(inc || null);
    setIncForm({
      title: inc?.title || "",
      description: inc?.description || "",
      severity: inc?.severity || "minor",
      status: inc?.status || "investigating",
      affected_service: inc?.affected_service || "",
    });
    setIncDialog(true);
  };

  const saveInc = async () => {
    const payload: any = {
      title: incForm.title,
      description: incForm.description,
      severity: incForm.severity,
      status: incForm.status,
      affected_service: incForm.affected_service || null,
    };
    if (incForm.status === "resolved" && editInc?.status !== "resolved") {
      payload.resolved_at = new Date().toISOString();
    }
    const { error } = editInc
      ? await (supabase as any).from("system_incidents").update(payload).eq("id", editInc.id)
      : await (supabase as any).from("system_incidents").insert(payload);
    if (error) { setAlert({ open: true, type: "error", title: "Lỗi", description: error.message }); return; }
    setAlert({ open: true, type: "success", title: "Thành công", description: editInc ? "Đã cập nhật sự cố" : "Đã tạo sự cố mới" });
    setIncDialog(false);
    fetchAll();
  };

  const deleteInc = async (id: string) => {
    await (supabase as any).from("system_incidents").delete().eq("id", id);
    toast({ title: "Đã xóa" });
    fetchAll();
  };

  const resolveInc = async (id: string) => {
    await (supabase as any).from("system_incidents").update({ status: "resolved", resolved_at: new Date().toISOString() }).eq("id", id);
    toast({ title: "✅ Đã đánh dấu giải quyết" });
    fetchAll();
  };

  const activeIncidents = incidents.filter(i => i.status !== "resolved");
  const allOk = services.every(s => s.status === "operational") && activeIncidents.length === 0;

  return (
    <AdminLayout>
      <SweetAlert open={alert.open} type={alert.type} title={alert.title} description={alert.description} onClose={() => setAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10"><Activity className="h-5 w-5 text-primary" /></div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Trạng thái hệ thống</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">Quản lý status page hiển thị cho người dùng</p>
            </div>
          </div>
          <Button variant="outline" onClick={fetchAll} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} /> Làm mới
          </Button>
        </div>

        {/* Overall banner */}
        <Card className={`border-l-4 ${allOk ? "border-l-green-500" : "border-l-yellow-500"}`}>
          <CardContent className="py-4 flex items-center gap-3">
            {allOk ? <CheckCircle className="h-6 w-6 text-green-500" /> : <AlertTriangle className="h-6 w-6 text-yellow-500" />}
            <div>
              <p className="font-bold">{allOk ? "Tất cả hệ thống hoạt động bình thường" : `${activeIncidents.length} sự cố đang diễn ra`}</p>
              <p className="text-xs text-muted-foreground">{services.length} dịch vụ được theo dõi • Trang công khai: /status</p>
            </div>
          </CardContent>
        </Card>

        <Tabs defaultValue="services">
          <TabsList>
            <TabsTrigger value="services">Dịch vụ ({services.length})</TabsTrigger>
            <TabsTrigger value="incidents">Sự cố ({incidents.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="services" className="space-y-3">
            <div className="flex justify-end">
              <Button onClick={() => openSvcDialog()}><Plus className="h-4 w-4 mr-2" /> Thêm dịch vụ</Button>
            </div>
            <Card>
              <CardContent className="p-0">
                <div className="space-y-2 p-3 md:hidden">
                  {services.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">Chưa có dịch vụ nào</p>
                  ) : services.map(s => (
                    <div key={s.id} className="p-3 rounded-lg border border-border/50">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          {statusIcon(s.status)}
                          <span className="font-medium text-sm">{s.service_name}</span>
                        </div>
                        <Badge variant="outline">{statusOptions.find(o => o.value === s.status)?.label || s.status}</Badge>
                      </div>
                      <div className="flex gap-1 mt-2 justify-end">
                        <Button size="sm" variant="ghost" className="h-7" onClick={() => openSvcDialog(s)}><Edit className="h-3 w-3" /></Button>
                        <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => deleteSvc(s.id)}><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Dịch vụ</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Mô tả</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {services.length === 0 ? (
                        <TableRow><TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Chưa có dịch vụ nào</TableCell></TableRow>
                      ) : services.map(s => (
                        <TableRow key={s.id}>
                          <TableCell className="font-medium flex items-center gap-2">{statusIcon(s.status)} {s.service_name}</TableCell>
                          <TableCell><Badge variant="outline">{statusOptions.find(o => o.value === s.status)?.label || s.status}</Badge></TableCell>
                          <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">{s.description || "—"}</TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openSvcDialog(s)}><Edit className="h-4 w-4" /></Button>
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteSvc(s.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="incidents" className="space-y-3">
            <div className="flex justify-end">
              <Button onClick={() => openIncDialog()}><Plus className="h-4 w-4 mr-2" /> Tạo sự cố</Button>
            </div>
            <Card>
              <CardContent className="p-0">
                <div className="space-y-2 p-3 md:hidden">
                  {incidents.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">Chưa có sự cố nào</p>
                  ) : incidents.map(inc => (
                    <div key={inc.id} className={`p-3 rounded-lg border ${inc.status !== "resolved" ? "border-yellow-500/30 bg-yellow-500/5" : "border-border/50"}`}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium text-sm">{inc.title}</span>
                        <Badge variant={inc.status === "resolved" ? "outline" : "secondary"}>
                          {incidentStatusOptions.find(o => o.value === inc.status)?.label || inc.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">{formatDate(inc.created_at)}</p>
                      <div className="flex gap-1 mt-2 justify-end">
                        {inc.status !== "resolved" && (
                          <Button size="sm" variant="outline" className="h-7 text-green-600" onClick={() => resolveInc(inc.id)}>
                            <CheckCircle className="h-3 w-3 mr-1" /> Giải quyết
                          </Button>
                        )}
                        <Button size="sm" variant="ghost" className="h-7" onClick={() => openIncDialog(inc)}><Edit className="h-3 w-3" /></Button>
                        <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => deleteInc(inc.id)}><Trash2 className="h-3 w-3" /></Button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="hidden md:block overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Tiêu đề</TableHead>
                        <TableHead>Mức độ</TableHead>
                        <TableHead>Trạng thái</TableHead>
                        <TableHead>Ngày tạo</TableHead>
                        <TableHead>Giải quyết</TableHead>
                        <TableHead></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {incidents.length === 0 ? (
                        <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Chưa có sự cố nào</TableCell></TableRow>
                      ) : incidents.map(inc => (
                        <TableRow key={inc.id} className={inc.status !== "resolved" ? "bg-yellow-500/5" : ""}>
                          <TableCell className="font-medium">{inc.title}</TableCell>
                          <TableCell>
                            <Badge variant={inc.severity === "critical" ? "destructive" : inc.severity === "major" ? "default" : "secondary"}>
                              {incidentSeverityOptions.find(o => o.value === inc.severity)?.label || inc.severity}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={inc.status === "resolved" ? "outline" : "secondary"}>
                              {incidentStatusOptions.find(o => o.value === inc.status)?.label || inc.status}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">{formatDate(inc.created_at)}</TableCell>
                          <TableCell className="text-xs">{inc.resolved_at ? formatDate(inc.resolved_at) : "—"}</TableCell>
                          <TableCell>
                            <div className="flex gap-1">
                              {inc.status !== "resolved" && (
                                <Button size="icon" variant="ghost" className="h-8 w-8 text-green-600" onClick={() => resolveInc(inc.id)}>
                                  <CheckCircle className="h-4 w-4" />
                                </Button>
                              )}
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openIncDialog(inc)}><Edit className="h-4 w-4" /></Button>
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => deleteInc(inc.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Service Dialog */}
      <Dialog open={svcDialog} onOpenChange={setSvcDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editSvc ? "Sửa dịch vụ" : "Thêm dịch vụ"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tên dịch vụ</Label>
              <Input value={svcForm.service_name} onChange={e => setSvcForm({ ...svcForm, service_name: e.target.value })} placeholder="VD: API Server" />
            </div>
            <div className="space-y-2">
              <Label>Trạng thái</Label>
              <Select value={svcForm.status} onValueChange={v => setSvcForm({ ...svcForm, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {statusOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Mô tả (tuỳ chọn)</Label>
              <Textarea value={svcForm.description} onChange={e => setSvcForm({ ...svcForm, description: e.target.value })} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSvcDialog(false)}>Hủy</Button>
            <Button onClick={saveSvc} disabled={!svcForm.service_name}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Incident Dialog */}
      <Dialog open={incDialog} onOpenChange={setIncDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editInc ? "Sửa sự cố" : "Tạo sự cố mới"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Tiêu đề</Label>
              <Input value={incForm.title} onChange={e => setIncForm({ ...incForm, title: e.target.value })} placeholder="VD: API Server gián đoạn" />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Mức độ</Label>
                <Select value={incForm.severity} onValueChange={v => setIncForm({ ...incForm, severity: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {incidentSeverityOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Trạng thái</Label>
                <Select value={incForm.status} onValueChange={v => setIncForm({ ...incForm, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {incidentStatusOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Dịch vụ bị ảnh hưởng (tuỳ chọn)</Label>
              <Input value={incForm.affected_service} onChange={e => setIncForm({ ...incForm, affected_service: e.target.value })} placeholder="VD: API Server" />
            </div>
            <div className="space-y-2">
              <Label>Mô tả</Label>
              <Textarea value={incForm.description} onChange={e => setIncForm({ ...incForm, description: e.target.value })} rows={3} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIncDialog(false)}>Hủy</Button>
            <Button onClick={saveInc} disabled={!incForm.title}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

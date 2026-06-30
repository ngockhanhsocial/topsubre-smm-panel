import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, AlertTriangle, XCircle, Clock, Activity, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";

const statusConfig: Record<string, { label: string; icon: typeof CheckCircle; color: string }> = {
  operational: { label: "Hoạt động bình thường", icon: CheckCircle, color: "text-green-500" },
  degraded: { label: "Giảm hiệu suất", icon: AlertTriangle, color: "text-yellow-500" },
  partial_outage: { label: "Gián đoạn một phần", icon: AlertTriangle, color: "text-orange-500" },
  major_outage: { label: "Gián đoạn nghiêm trọng", icon: XCircle, color: "text-red-500" },
  maintenance: { label: "Bảo trì", icon: Clock, color: "text-blue-500" },
};

const severityConfig: Record<string, { label: string; color: string }> = {
  minor: { label: "Nhỏ", color: "bg-yellow-500/10 text-yellow-600" },
  major: { label: "Lớn", color: "bg-orange-500/10 text-orange-600" },
  critical: { label: "Nghiêm trọng", color: "bg-red-500/10 text-red-600" },
};

const incidentStatusMap: Record<string, string> = {
  investigating: "Đang điều tra",
  identified: "Đã xác định",
  monitoring: "Đang theo dõi",
  resolved: "Đã giải quyết",
};

export default function StatusPage() {
  const { data: services = [] } = useQuery({
    queryKey: ["system-status"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("system_status").select("*").order("created_at");
      return data || [];
    },
    refetchInterval: 30000,
  });

  const { data: incidents = [] } = useQuery({
    queryKey: ["system-incidents"],
    queryFn: async () => {
      const { data } = await (supabase as any)
        .from("system_incidents")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20);
      return data || [];
    },
    refetchInterval: 30000,
  });

  const allOperational = services.length === 0 || services.every((s: any) => s.status === "operational");
  const activeIncidents = incidents.filter((i: any) => i.status !== "resolved");

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-3xl mx-auto py-8 px-4">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <Activity className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-2xl font-bold">Trạng thái hệ thống</h1>
              <p className="text-sm text-muted-foreground">Cập nhật mỗi 30 giây</p>
            </div>
          </div>
          <Button variant="outline" size="sm" asChild>
            <Link to="/"><ArrowLeft className="h-4 w-4 mr-1" /> Quay lại</Link>
          </Button>
        </div>

        {/* Overall status */}
        <Card className={`mb-6 border-l-4 ${allOperational && activeIncidents.length === 0 ? "border-l-green-500" : "border-l-yellow-500"}`}>
          <CardContent className="py-5 flex items-center gap-3">
            {allOperational && activeIncidents.length === 0 ? (
              <>
                <CheckCircle className="h-8 w-8 text-green-500" />
                <div>
                  <p className="font-bold text-lg">Tất cả hệ thống hoạt động bình thường</p>
                  <p className="text-sm text-muted-foreground">Không có sự cố nào đang diễn ra</p>
                </div>
              </>
            ) : (
              <>
                <AlertTriangle className="h-8 w-8 text-yellow-500" />
                <div>
                  <p className="font-bold text-lg">Một số hệ thống đang gặp sự cố</p>
                  <p className="text-sm text-muted-foreground">{activeIncidents.length} sự cố đang được xử lý</p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Services list */}
        {services.length > 0 && (
          <Card className="mb-6">
            <CardHeader><CardTitle className="text-lg">Trạng thái dịch vụ</CardTitle></CardHeader>
            <CardContent className="p-0">
              {services.map((svc: any) => {
                const config = statusConfig[svc.status] || statusConfig.operational;
                const Icon = config.icon;
                return (
                  <div key={svc.id} className="flex items-center justify-between py-3 px-5 border-b border-border/50 last:border-0">
                    <span className="font-medium text-sm">{svc.service_name}</span>
                    <div className="flex items-center gap-2">
                      <Icon className={`h-4 w-4 ${config.color}`} />
                      <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        )}

        {/* Active incidents */}
        {activeIncidents.length > 0 && (
          <div className="mb-6">
            <h2 className="text-lg font-bold mb-3">Sự cố đang diễn ra</h2>
            <div className="space-y-3">
              {activeIncidents.map((inc: any) => {
                const sev = severityConfig[inc.severity] || severityConfig.minor;
                return (
                  <Card key={inc.id} className="border-l-4 border-l-yellow-500">
                    <CardContent className="py-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3 className="font-semibold text-sm">{inc.title}</h3>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge className={sev.color} variant="secondary">{sev.label}</Badge>
                          <Badge variant="outline">{incidentStatusMap[inc.status] || inc.status}</Badge>
                        </div>
                      </div>
                      {inc.description && <p className="text-sm text-muted-foreground">{inc.description}</p>}
                      <p className="text-xs text-muted-foreground mt-2">{new Date(inc.created_at).toLocaleString("vi-VN")}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        )}

        {/* Recent resolved incidents */}
        {incidents.filter((i: any) => i.status === "resolved").length > 0 && (
          <div>
            <h2 className="text-lg font-bold mb-3">Sự cố đã giải quyết</h2>
            <div className="space-y-3">
              {incidents.filter((i: any) => i.status === "resolved").slice(0, 10).map((inc: any) => (
                <Card key={inc.id} className="opacity-70">
                  <CardContent className="py-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-sm">{inc.title}</p>
                        <p className="text-xs text-muted-foreground">{new Date(inc.created_at).toLocaleString("vi-VN")}
                          {inc.resolved_at && ` — Giải quyết lúc ${new Date(inc.resolved_at).toLocaleString("vi-VN")}`}
                        </p>
                      </div>
                      <Badge variant="outline" className="text-green-600">Đã giải quyết</Badge>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground mt-8">
          Cập nhật lần cuối: {new Date().toLocaleString("vi-VN")}
        </p>
      </div>
    </div>
  );
}
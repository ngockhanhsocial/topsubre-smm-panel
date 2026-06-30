import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { Clock, Copy, Play, Info, RefreshCw, KeyRound, Terminal } from "lucide-react";

type CronJob = {
  key: string;
  name: string;
  description: string;
  fn: string;
  recommended: string;
  lastRunKey: string;
};

const JOBS: CronJob[] = [
  {
    key: "order_status_sync",
    name: "Đồng bộ trạng thái đơn",
    description: "Cập nhật start_count / remains / status từ nhà cung cấp về đơn của khách.",
    fn: "order-status-sync",
    recommended: "Mỗi 1 phút",
    lastRunKey: "order_status_sync_last_run",
  },
  {
    key: "auto_sync",
    name: "Tự động đồng bộ giá & trạng thái dịch vụ",
    description: "Quét tất cả NCC: cập nhật giá bán theo markup, bật/tắt dịch vụ theo trạng thái NCC.",
    fn: "auto-sync",
    recommended: "Mỗi 30 phút",
    lastRunKey: "auto_sync_last_run",
  },
  {
    key: "scheduled_orders",
    name: "Xử lý đơn hẹn giờ",
    description: "Gửi đơn đã đặt lịch khi tới giờ.",
    fn: "process-scheduled-orders",
    recommended: "Mỗi 5 phút",
    lastRunKey: "scheduled_orders_last_run",
  },
  {
    key: "provider_sync_balance",
    name: "Quét số dư nhà cung cấp",
    description: "Cập nhật số dư + cờ low_balance cho mọi NCC để hiển thị trên dashboard.",
    fn: "provider-sync",
    recommended: "Mỗi 2 giờ",
    lastRunKey: "provider_balance_last_run",
  },
];

function fmtTime(s?: string | null) {
  if (!s) return "Chưa chạy";
  try {
    const d = new Date(s);
    return d.toLocaleString("vi-VN");
  } catch {
    return s;
  }
}

export default function CronJobsTab() {
  const { toast } = useToast();
  const [lastRuns, setLastRuns] = useState<Record<string, string>>({});
  const [cronSecret, setCronSecret] = useState<string>("");
  const [running, setRunning] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const baseUrl = (import.meta.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("site_settings")
      .select("key, value")
      .in("key", [...JOBS.map((j) => j.lastRunKey), "internal_cron_secret"]);
    const map: Record<string, string> = {};
    let secret = "";
    (data || []).forEach((r: any) => {
      if (r.key === "internal_cron_secret") secret = r.value || "";
      else map[r.key] = r.value;
    });
    setLastRuns(map);
    setCronSecret(secret);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const copy = async (text: string, label = "Đã copy") => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: label });
    } catch {
      toast({ title: "Copy thất bại", variant: "destructive" });
    }
  };

  const runNow = async (job: CronJob) => {
    setRunning(job.key);
    const body = job.fn === "process-scheduled-orders" ? undefined : {};
    const { error } = await supabase.functions.invoke(job.fn, { body });
    setRunning(null);
    if (error) {
      toast({ title: `Chạy thất bại: ${job.name}`, description: error.message, variant: "destructive" });
    } else {
      toast({ title: `Đã chạy: ${job.name}` });
      load();
    }
  };

  const regenSecret = async () => {
    const value = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const { error } = await supabase
      .from("site_settings")
      .upsert({ key: "internal_cron_secret", value }, { onConflict: "key" });
    if (error) {
      toast({ title: "Tạo secret thất bại", description: error.message, variant: "destructive" });
      return;
    }
    setCronSecret(value);
    toast({ title: "Đã tạo mới Cron Secret" });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-5 w-5 text-primary" /> Cron Jobs
          </CardTitle>
          <CardDescription className="flex items-start gap-2 text-xs">
            <Info className="h-3.5 w-3.5 mt-0.5 shrink-0 text-primary" />
            <span>
              Thiết lập các Cron Jobs sau trên hosting/server (hoặc cron-job.org) để hệ thống hoạt động tự động.
              Nhấn nút <b>Copy URL</b> hoặc <b>Copy cURL</b> để sao chép lệnh.
            </span>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border bg-muted/30 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 text-xs font-medium mb-1">
                <KeyRound className="h-3.5 w-3.5 text-primary" /> Cron Secret (đặt ở header <code>x-cron-secret</code>)
              </div>
              <code className="block text-[11px] bg-background border rounded px-2 py-1 truncate">
                {cronSecret || "Chưa tạo — nhấn nút bên phải"}
              </code>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => copy(cronSecret, "Đã copy secret")} disabled={!cronSecret}>
                <Copy className="h-3.5 w-3.5 mr-1" /> Copy
              </Button>
              <Button size="sm" onClick={regenSecret}>
                <RefreshCw className="h-3.5 w-3.5 mr-1" /> Tạo mới
              </Button>
            </div>
          </div>

          <div className="hidden md:block rounded-lg border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[200px]">Tên Cron Job</TableHead>
                  <TableHead>Đường dẫn</TableHead>
                  <TableHead className="w-[130px]">Khuyến nghị</TableHead>
                  <TableHead className="w-[180px]">Lần chạy cuối</TableHead>
                  <TableHead className="w-[260px] text-right">Hành động</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {JOBS.map((job) => {
                  const url = `${baseUrl}/functions/v1/${job.fn}`;
                  const curl = `curl -X POST "${url}" -H "x-cron-secret: ${cronSecret || "<SECRET>"}" -H "Content-Type: application/json" -d '{}'`;
                  return (
                    <TableRow key={job.key}>
                      <TableCell>
                        <div className="font-medium text-sm text-primary">{job.name}</div>
                        <div className="text-[11px] text-muted-foreground">{job.description}</div>
                      </TableCell>
                      <TableCell>
                        <code className="text-[11px] bg-muted px-2 py-1 rounded block truncate max-w-[280px]">
                          {url}
                        </code>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{job.recommended}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">{fmtTime(lastRuns[job.lastRunKey])}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1.5">
                          <Button size="sm" variant="ghost" onClick={() => copy(url, "Đã copy URL")} title="Copy URL">
                            <Copy className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => copy(curl, "Đã copy cURL")} title="Copy cURL">
                            <Terminal className="h-3.5 w-3.5" />
                          </Button>
                          <Button size="sm" onClick={() => runNow(job)} disabled={running === job.key}>
                            <Play className="h-3.5 w-3.5 mr-1" />
                            {running === job.key ? "Đang chạy..." : "Chạy ngay"}
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>

          {/* Mobile card view */}
          <div className="md:hidden space-y-3">
            {JOBS.map((job) => {
              const url = `${baseUrl}/functions/v1/${job.fn}`;
              const curl = `curl -X POST "${url}" -H "x-cron-secret: ${cronSecret || "<SECRET>"}" -H "Content-Type: application/json" -d '{}'`;
              return (
                <div key={job.key} className="rounded-lg border bg-card p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-medium text-sm text-primary">{job.name}</div>
                      <div className="text-[11px] text-muted-foreground">{job.description}</div>
                    </div>
                    <Badge variant="secondary" className="shrink-0">{job.recommended}</Badge>
                  </div>
                  <code className="block text-[11px] bg-muted px-2 py-1 rounded break-all">{url}</code>
                  <div className="text-[11px] text-muted-foreground">Lần chạy cuối: {fmtTime(lastRuns[job.lastRunKey])}</div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => copy(url, "Đã copy URL")}>
                      <Copy className="h-3.5 w-3.5 mr-1" /> URL
                    </Button>
                    <Button size="sm" variant="outline" className="flex-1" onClick={() => copy(curl, "Đã copy cURL")}>
                      <Terminal className="h-3.5 w-3.5 mr-1" /> cURL
                    </Button>
                    <Button size="sm" className="flex-1" onClick={() => runNow(job)} disabled={running === job.key}>
                      <Play className="h-3.5 w-3.5 mr-1" /> Chạy
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>

          <Button variant="outline" size="sm" onClick={load} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1 ${loading ? "animate-spin" : ""}`} /> Làm mới
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

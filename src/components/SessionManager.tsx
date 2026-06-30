import { getClientIp } from "@/lib/getClientIp";
import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Monitor, Smartphone, Globe, Trash2, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

function parseUA(ua: string): { device: string; browser: string; icon: typeof Monitor } {
  const isMobile = /mobile|android|iphone|ipad/i.test(ua);
  let browser = "Unknown";
  if (ua.includes("Chrome") && !ua.includes("Edg")) browser = "Chrome";
  else if (ua.includes("Firefox")) browser = "Firefox";
  else if (ua.includes("Safari") && !ua.includes("Chrome")) browser = "Safari";
  else if (ua.includes("Edg")) browser = "Edge";
  return {
    device: isMobile ? "Mobile" : "Desktop",
    browser,
    icon: isMobile ? Smartphone : Monitor,
  };
}

export default function SessionManager() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSessions = async () => {
    if (!user) return;
    setLoading(true);

    // Record current session
    const ip = await getClientIp();

    await supabase.from("user_sessions").upsert({
      user_id: user.id,
      ip_address: ip,
      user_agent: navigator.userAgent,
      device_info: parseUA(navigator.userAgent).device + " - " + parseUA(navigator.userAgent).browser,
      last_active: new Date().toISOString(),
      is_current: true,
    }, { onConflict: "id" });

    const { data } = await supabase
      .from("user_sessions")
      .select("*")
      .eq("user_id", user.id)
      .order("last_active", { ascending: false });

    setSessions(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchSessions();
  }, [user]);

  const revokeSession = async (id: string) => {
    await supabase.from("user_sessions").delete().eq("id", id);
    toast({ title: "Đã thu hồi phiên đăng nhập" });
    fetchSessions();
  };

  const revokeAll = async () => {
    if (!user) return;
    await supabase.from("user_sessions").delete().eq("user_id", user.id).eq("is_current", false);
    toast({ title: "Đã thu hồi tất cả phiên khác" });
    fetchSessions();
  };

  const timeAgo = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Vừa xong";
    if (mins < 60) return `${mins} phút trước`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} giờ trước`;
    return `${Math.floor(hours / 24)} ngày trước`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">{sessions.length} phiên đăng nhập</p>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" className="gap-1.5 h-8" onClick={fetchSessions}>
            <RefreshCw className="h-3.5 w-3.5" /> Làm mới
          </Button>
          {sessions.filter(s => !s.is_current).length > 0 && (
            <Button variant="destructive" size="sm" className="gap-1.5 h-8" onClick={revokeAll}>
              <Trash2 className="h-3.5 w-3.5" /> Thu hồi tất cả
            </Button>
          )}
        </div>
      </div>

      <div className="space-y-2">
        {sessions.map((s) => {
          const ua = parseUA(s.user_agent || "");
          const Icon = ua.icon;
          return (
            <div key={s.id} className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/30 group">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="text-sm font-medium text-foreground">{ua.browser} • {ua.device}</p>
                  {s.is_current && (
                    <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30 text-[10px] h-5">
                      Phiên hiện tại
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Globe className="h-3 w-3" />
                  <span>{s.ip_address || "Unknown"}</span>
                  <span>•</span>
                  <span>{timeAgo(s.last_active)}</span>
                </div>
              </div>
              {!s.is_current && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="opacity-0 group-hover:opacity-100 text-destructive hover:text-destructive h-8"
                  onClick={() => revokeSession(s.id)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          );
        })}
        {sessions.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">Không có phiên đăng nhập nào</p>
        )}
      </div>
    </div>
  );
}

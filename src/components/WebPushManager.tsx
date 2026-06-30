import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, BellOff, BellRing, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";

const isNotificationSupported = () =>
  "Notification" in window && "serviceWorker" in navigator;

export default function WebPushManager() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [permission, setPermission] = useState<NotificationPermission>(
    isNotificationSupported() ? Notification.permission : "denied"
  );

  // Fetch push preferences
  const { data: prefs } = useQuery({
    queryKey: ["push-preferences", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("push_preferences")
        .select("*")
        .eq("user_id", user?.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user,
  });

  // Create default preferences if none exist
  useEffect(() => {
    if (user && prefs === null) {
      supabase
        .from("push_preferences")
        .insert({ user_id: user.id, enabled: permission === "granted" })
        .then(() => queryClient.invalidateQueries({ queryKey: ["push-preferences", user.id] }));
    }
  }, [user, prefs]);

  // Listen for new notifications via realtime
  useEffect(() => {
    if (!user || permission !== "granted" || !prefs?.enabled) return;

    const channel = supabase
      .channel("web-push-notifications")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload: any) => {
          const notif = payload.new;
          if (!notif) return;

          // Check type-specific preferences
          const type = notif.type || "info";
          if (type === "success" && !prefs?.notify_deposit) return;
          if (type === "info" && !prefs?.notify_order_status) return;
          if (type === "error" && !prefs?.notify_system) return;

          // Show browser notification
          try {
            const n = new Notification(notif.title || "Thông báo mới", {
              body: notif.message || "",
              icon: "/favicon.ico",
              badge: "/favicon.ico",
              tag: notif.id,
              requireInteraction: false,
            });
            n.onclick = () => {
              window.focus();
              n.close();
            };
          } catch {
            // Fallback: do nothing
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, permission, prefs]);

  const requestPermission = async () => {
    if (!isNotificationSupported()) {
      toast({ title: "Trình duyệt không hỗ trợ", description: "Vui lòng sử dụng Chrome, Edge hoặc Firefox", variant: "destructive" });
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      toast({ title: "🔔 Đã bật thông báo đẩy!" });
      if (user) {
        await supabase.from("push_preferences").upsert({
          user_id: user.id,
          enabled: true,
          updated_at: new Date().toISOString(),
        }, { onConflict: "user_id" });
        queryClient.invalidateQueries({ queryKey: ["push-preferences", user.id] });
      }
    } else {
      toast({ title: "Thông báo bị từ chối", description: "Bạn có thể bật lại trong cài đặt trình duyệt", variant: "destructive" });
    }
  };

  const togglePreference = async (key: string, value: boolean) => {
    if (!user) return;
    await supabase.from("push_preferences").upsert({
      user_id: user.id,
      [key]: value,
      updated_at: new Date().toISOString(),
    }, { onConflict: "user_id" });
    queryClient.invalidateQueries({ queryKey: ["push-preferences", user.id] });
  };

  if (!user || !isNotificationSupported()) return null;

  if (permission !== "granted") {
    return (
      <Button
        variant="ghost"
        size="icon"
        className="relative"
        onClick={requestPermission}
        title="Bật thông báo đẩy"
      >
        <BellOff className="h-5 w-5 text-muted-foreground" />
      </Button>
    );
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" title="Cài đặt thông báo đẩy">
          <BellRing className="h-5 w-5 text-primary" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-4" align="end">
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Settings2 className="h-4 w-4 text-primary" />
            <h4 className="text-sm font-semibold">Cài đặt thông báo đẩy</h4>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm">Bật thông báo</Label>
              <Switch
                checked={prefs?.enabled ?? true}
                onCheckedChange={(v) => togglePreference("enabled", v)}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Trạng thái đơn hàng</Label>
              <Switch
                checked={prefs?.notify_order_status ?? true}
                onCheckedChange={(v) => togglePreference("notify_order_status", v)}
                disabled={!prefs?.enabled}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Nạp tiền thành công</Label>
              <Switch
                checked={prefs?.notify_deposit ?? true}
                onCheckedChange={(v) => togglePreference("notify_deposit", v)}
                disabled={!prefs?.enabled}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Thông báo hệ thống</Label>
              <Switch
                checked={prefs?.notify_system ?? true}
                onCheckedChange={(v) => togglePreference("notify_system", v)}
                disabled={!prefs?.enabled}
              />
            </div>
          </div>

          <p className="text-[10px] text-muted-foreground">
            Thông báo đẩy sẽ hiển thị ngay cả khi bạn không mở trang web.
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

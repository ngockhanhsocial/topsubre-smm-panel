import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { CheckCircle2, ShoppingCart } from "lucide-react";
import { cn } from "@/lib/utils";

interface RecentOrder {
  id: string;
  quantity: number;
  status: string;
  created_at: string;
  service_name: string;
}

export default function SocialProofWidget() {
  const [visible, setVisible] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  const { data: recentOrders = [] } = useQuery({
    queryKey: ["social-proof-orders"],
    queryFn: async () => {
      const { data } = await supabase
        .from("orders")
        .select("id, quantity, status, created_at, service_id")
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(20);

      if (!data || data.length === 0) return [];

      const serviceIds = [...new Set(data.map(o => o.service_id).filter(Boolean))];
      const { data: services } = await supabase
        .from("services")
        .select("id, name")
        .in("id", serviceIds);

      const svcMap: Record<string, string> = {};
      (services || []).forEach(s => { svcMap[s.id] = s.name; });

      return data.map(o => ({
        id: o.id,
        quantity: o.quantity,
        status: o.status,
        created_at: o.created_at,
        service_name: o.service_id ? (svcMap[o.service_id] || "Dịch vụ SMM") : "Dịch vụ SMM",
      }));
    },
    staleTime: 120000,
  });

  useEffect(() => {
    if (recentOrders.length === 0) return;

    // Show first notification after 5s
    const initialDelay = setTimeout(() => {
      setVisible(true);
      // Hide after 4s
      setTimeout(() => setVisible(false), 4000);
    }, 5000);

    // Cycle through orders every 10s
    const interval = setInterval(() => {
      setCurrentIndex(prev => (prev + 1) % recentOrders.length);
      setVisible(true);
      setTimeout(() => setVisible(false), 4000);
    }, 10000);

    return () => {
      clearTimeout(initialDelay);
      clearInterval(interval);
    };
  }, [recentOrders.length]);

  if (recentOrders.length === 0) return null;

  const order = recentOrders[currentIndex];
  if (!order) return null;

  const anonymousUser = `Khách ***${order.id.slice(-3)}`;
  const timeAgo = getTimeAgo(order.created_at);
  const truncatedName = order.service_name.length > 35
    ? order.service_name.slice(0, 35) + "..."
    : order.service_name;

  return (
    <div
      className={cn(
        "fixed bottom-5 left-5 z-40 max-w-[320px] transition-all duration-500",
        visible
          ? "translate-y-0 opacity-100"
          : "translate-y-4 opacity-0 pointer-events-none"
      )}
    >
      <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-3 shadow-lg backdrop-blur-sm">
        <div className="shrink-0 w-9 h-9 rounded-full bg-green-500/10 flex items-center justify-center">
          <CheckCircle2 className="h-4.5 w-4.5 text-green-500" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-foreground leading-tight">
            {anonymousUser} <span className="text-muted-foreground font-normal">vừa mua</span>
          </p>
          <p className="text-[11px] text-primary font-medium mt-0.5 truncate" title={order.service_name}>
            {truncatedName}
          </p>
          <div className="flex items-center gap-2 mt-1 text-[10px] text-muted-foreground">
            <span className="flex items-center gap-0.5">
              <ShoppingCart className="h-3 w-3" />
              {order.quantity.toLocaleString("vi-VN")}
            </span>
            <span>•</span>
            <span>{timeAgo}</span>
          </div>
        </div>
        <button
          onClick={() => setVisible(false)}
          className="shrink-0 text-muted-foreground hover:text-foreground text-xs p-0.5"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

function getTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "vừa xong";
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `${days} ngày trước`;
}

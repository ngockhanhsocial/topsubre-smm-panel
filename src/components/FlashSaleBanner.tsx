import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Zap, Clock } from "lucide-react";

export default function FlashSaleBanner() {
  const [now, setNow] = useState(new Date());

  const { data: activeSales = [] } = useQuery({
    queryKey: ["active-flash-sales"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("flash_sales")
        .select("*")
        .eq("is_active", true)
        .order("end_at", { ascending: true });
      return (data || []).filter((s: any) => {
        const start = new Date(s.start_at);
        const end = new Date(s.end_at);
        const now = new Date();
        return now >= start && now <= end;
      });
    },
    refetchInterval: 30000,
  });

  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  if (activeSales.length === 0) return null;

  const sale = activeSales[0];
  const end = new Date(sale.end_at);
  const diff = Math.max(0, end.getTime() - now.getTime());
  const hours = Math.floor(diff / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  return (
    <div className="relative overflow-hidden rounded-xl border border-primary/30 bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 p-3 sm:p-4">
      <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full -translate-y-1/2 translate-x-1/2" />
      <div className="flex items-center gap-3 flex-wrap relative z-10">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-lg bg-primary/10 flex items-center justify-center animate-pulse">
            <Zap className="h-5 w-5 text-primary" />
          </div>
          <div>
            <p className="font-bold text-sm text-primary">{sale.name}</p>
            {sale.description && <p className="text-[10px] text-muted-foreground">{sale.description}</p>}
          </div>
        </div>

        <Badge className="bg-primary text-primary-foreground text-xs font-bold">
          Giảm {sale.discount_type === "percent" ? `${sale.discount_value}%` : `${new Intl.NumberFormat("vi-VN").format(sale.discount_value)}đ`}
        </Badge>

        <div className="flex items-center gap-1.5 ml-auto">
          <Clock className="h-3.5 w-3.5 text-muted-foreground" />
          <div className="flex gap-1">
            {[
              { val: hours, label: "h" },
              { val: minutes, label: "m" },
              { val: seconds, label: "s" },
            ].map((t) => (
              <span key={t.label} className="bg-foreground/10 rounded px-1.5 py-0.5 text-xs font-mono font-bold tabular-nums">
                {String(t.val).padStart(2, "0")}{t.label}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

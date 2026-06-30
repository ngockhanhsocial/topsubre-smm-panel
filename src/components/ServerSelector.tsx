import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Server, Star, Zap, Pause, Wrench, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { htmlToText } from "@/lib/sanitize";

const noteToText = (raw: string | null | undefined): string => htmlToText(raw);

type ServerRow = {
  id: string;
  service_id: string;
  server_no: number;
  name: string;
  provider_id: string | null;
  price_per_1000: number;
  min_quantity: number;
  max_quantity: number;
  status: "active" | "slow" | "paused" | "maintenance";
  is_default: boolean;
  is_active: boolean;
  note: string;
};

interface Props {
  serviceId: string | null;
  servicePrice: number;
  selectedId: string | null;
  onChange: (id: string | null, server: ServerRow | null) => void;
  formatPrice: (n: number) => string;
  currencyLabel: string;
  pricingMode?: string; // "per_1" | "per_1000"
}

const STATUS_META: Record<string, { label: string; color: string; bg: string; icon: any }> = {
  active: { label: "Hoạt động", color: "text-emerald-500", bg: "bg-emerald-500/10 border-emerald-500/30", icon: Zap },
  slow: { label: "Chậm", color: "text-amber-500", bg: "bg-amber-500/10 border-amber-500/30", icon: Server },
  paused: { label: "Tạm dừng", color: "text-gray-500", bg: "bg-gray-500/10 border-gray-500/30", icon: Pause },
  maintenance: { label: "Bảo trì", color: "text-red-500", bg: "bg-red-500/10 border-red-500/30", icon: Wrench },
};

export default function ServerSelector({ serviceId, selectedId, onChange, formatPrice, currencyLabel, pricingMode = "per_1000" }: Props) {
  const [rows, setRows] = useState<ServerRow[]>([]);
  const [providers, setProviders] = useState<Record<string, string>>({});

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("api_provider_public_names" as any).select("id, name");
      const map: Record<string, string> = {};
      (data || []).forEach((p: any) => { map[p.id] = p.name; });
      setProviders(map);
    })();
  }, []);

  useEffect(() => {
    if (!serviceId) { setRows([]); return; }
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("service_servers" as any)
        .select("*")
        .eq("service_id", serviceId)
        .eq("is_active", true)
        .order("sort_order");
      if (cancelled) return;
      const list = ((data as any[]) || []) as ServerRow[];
      setRows(list);
      if (list.length > 0) {
        const stillValid = selectedId && list.some(r => r.id === selectedId);
        if (!stillValid) {
          const def = list.find(r => r.is_default && r.status !== "paused" && r.status !== "maintenance")
            || list.find(r => r.status !== "paused" && r.status !== "maintenance")
            || list[0];
          onChange(def?.id || null, def || null);
        }
      } else {
        onChange(null, null);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceId]);

  if (!serviceId || rows.length === 0) return null;

  const selected = rows.find(r => r.id === selectedId) || null;
  const selectedMeta = selected ? STATUS_META[selected.status] || STATUS_META.active : null;

  return (
    <div className="space-y-2.5">
      <Label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
        <Server className="h-4 w-4 text-primary" />
        Chọn máy chủ ({rows.length})
      </Label>

      {/* Grid of servers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {rows.map((r) => {
          const meta = STATUS_META[r.status] || STATUS_META.active;
          const Icon = meta.icon;
          const disabled = r.status === "paused" || r.status === "maintenance";
          const isSel = selectedId === r.id;
          const displayPrice = pricingMode === "per_1" ? r.price_per_1000 / 1000 : r.price_per_1000;
          const displaySuffix = pricingMode === "per_1" ? "/1" : "/1k";
          return (
            <button
              key={r.id}
              type="button"
              disabled={disabled}
              onClick={() => onChange(r.id, r)}
              className={cn(
                "text-left p-3 rounded-lg border transition-all relative",
                isSel
                  ? "border-primary bg-primary/10 ring-2 ring-primary/30 shadow-sm"
                  : "border-border bg-card hover:border-primary/50 hover:bg-muted/50",
                disabled && "opacity-50 cursor-not-allowed"
              )}
            >
              {isSel && (
                <CheckCircle2 className="h-4 w-4 text-primary absolute top-2 right-2" />
              )}
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Badge variant={isSel ? "default" : "outline"} className="gap-1 text-[10px] py-0 h-5">
                  {r.is_default && <Star className="h-2.5 w-2.5" />}
                  Server {r.server_no}
                </Badge>
                <Icon className={cn("h-3.5 w-3.5", meta.color)} />
                <span className={cn("text-[11px] font-medium", meta.color)}>{meta.label}</span>
              </div>
              <div className="font-medium text-sm truncate pr-5">{r.name || `Server ${r.server_no}`}</div>
              <div className="flex items-center justify-between mt-1.5 gap-2 flex-wrap">
                <span className="text-xs font-bold text-primary">
                  {formatPrice(displayPrice)} {currencyLabel}{displaySuffix}
                </span>
                <span className="text-[10px] text-muted-foreground">
                  Min {r.min_quantity.toLocaleString()} • Max {r.max_quantity.toLocaleString()}
                </span>
              </div>
              {r.provider_id && providers[r.provider_id] && (
                <div className="text-[10px] text-muted-foreground mt-0.5 truncate">
                  NCC: {providers[r.provider_id]}
                </div>
              )}
              {(() => { const t = noteToText(r.note); return t ? <div className="text-[11px] text-muted-foreground mt-1 line-clamp-1 italic">{t}</div> : null; })()}
            </button>
          );
        })}
      </div>

      {/* Selected server info card */}
      {selected && selectedMeta && (
        <div className={cn("rounded-lg border p-3 space-y-1.5", selectedMeta.bg)}>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
              <span>Đang đặt qua</span>
              <Badge variant="default" className="gap-1 text-[10px]">
                {selected.is_default && <Star className="h-2.5 w-2.5" />}
                Server {selected.server_no}: {selected.name || "—"}
              </Badge>
            </div>
            <span className={cn("text-[11px] font-medium", selectedMeta.color)}>
              ● {selectedMeta.label}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-[11px] text-muted-foreground">
            <div>
              <span className="text-muted-foreground">Giá: </span>
              <span className="font-bold text-primary">
                {formatPrice(pricingMode === "per_1" ? selected.price_per_1000 / 1000 : selected.price_per_1000)} {currencyLabel}
                {pricingMode === "per_1" ? "/1 lượt" : "/1.000 lượt"}
              </span>
            </div>
            <div>
              <span>NCC: </span>
              <span className="font-medium text-foreground">
                {selected.provider_id ? (providers[selected.provider_id] || "—") : "Thủ công"}
              </span>
            </div>
            <div>
              <span>Min – Max: </span>
              <span className="font-medium text-foreground">
                {selected.min_quantity.toLocaleString()} – {selected.max_quantity.toLocaleString()}
              </span>
            </div>
            <div>
              <span>Trạng thái: </span>
              <span className={cn("font-medium", selectedMeta.color)}>{selectedMeta.label}</span>
            </div>
          </div>
          {(() => {
            const t = noteToText(selected.note);
            return t ? (
              <div className="text-[11px] text-muted-foreground italic border-t border-border/50 pt-1.5 mt-1.5">
                📝 {t}
              </div>
            ) : null;
          })()}
        </div>
      )}
    </div>
  );
}

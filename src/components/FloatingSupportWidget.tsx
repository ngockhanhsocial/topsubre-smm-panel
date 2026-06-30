import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ScrollArea } from "@/components/ui/scroll-area";
import { X, ExternalLink, Globe, HelpCircle, MessageCircle } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { cn } from "@/lib/utils";

export default function FloatingSupportWidget() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"contacts" | "faq">("contacts");

  const { data: contacts = [] } = useQuery({
    queryKey: ["widget-contacts"],
    queryFn: async () => {
      const { data } = await supabase.from("contact_links").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
    staleTime: 300000,
  });

  const { data: faqs = [] } = useQuery({
    queryKey: ["widget-faqs"],
    queryFn: async () => {
      const { data } = await supabase.from("faqs").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
    staleTime: 300000,
  });

  const { data: quickContacts } = useQuery({
    queryKey: ["quick-contacts"],
    queryFn: async () => {
      const keys = ["contact_zalo", "contact_phone", "contact_facebook", "contact_telegram"];
      const { data } = await supabase.from("site_settings").select("key, value").in("key", keys);
      const map: Record<string, string> = {};
      (data || []).forEach((s) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 300000,
  });

  const quickLinks = [
    { key: "contact_zalo", label: "Zalo", icon: "💬", color: "bg-blue-500", getUrl: (v: string) => `https://zalo.me/${v}` },
    { key: "contact_phone", label: "Gọi điện", icon: "📞", color: "bg-green-500", getUrl: (v: string) => `tel:${v}` },
    { key: "contact_facebook", label: "Facebook", icon: "👤", color: "bg-blue-600", getUrl: (v: string) => v },
    { key: "contact_telegram", label: "Telegram", icon: "✈️", color: "bg-sky-500", getUrl: (v: string) => v },
  ];

  const activeQuickLinks = quickLinks.filter(l => quickContacts?.[l.key]);
  const hasContent = contacts.length > 0 || faqs.length > 0 || activeQuickLinks.length > 0;

  if (!hasContent) return null;

  return (
    <>
      <div className="fixed bottom-5 right-5 z-50">
        {!open && activeQuickLinks.length > 0 && (
          <div className="absolute bottom-14 right-0 flex flex-col gap-2 items-end">
            {activeQuickLinks.map((link, i) => (
              <a
                key={link.key}
                href={link.getUrl(quickContacts![link.key])}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "flex items-center gap-2 px-3 py-1.5 rounded-full shadow-lg text-white text-xs font-medium transition-all duration-300 hover:scale-105 hover:shadow-xl",
                  link.color
                )}
                style={{
                  animationDelay: `${i * 100}ms`,
                  animation: "fadeInUp 0.3s ease-out forwards",
                  opacity: 0,
                }}
              >
                <span className="text-sm">{link.icon}</span>
                <span>{link.label}</span>
              </a>
            ))}
          </div>
        )}

        <button
          onClick={() => setOpen(!open)}
          className={cn(
            "w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 hover:scale-110",
            open
              ? "bg-muted text-muted-foreground"
              : "gradient-primary text-primary-foreground animate-bounce-gentle"
          )}
          style={{ animationDuration: "3s" }}
        >
          {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
        </button>
      </div>

      <div
        className={cn(
          "fixed bottom-20 right-5 z-50 w-80 max-h-[70vh] rounded-2xl border border-border bg-card shadow-2xl transition-all duration-300 origin-bottom-right overflow-hidden",
          open ? "scale-100 opacity-100" : "scale-75 opacity-0 pointer-events-none"
        )}
      >
        <div className="gradient-primary p-4">
          <h3 className="text-sm font-bold text-primary-foreground">💬 Hỗ trợ & Liên hệ</h3>
          <p className="text-[11px] text-primary-foreground/70 mt-0.5">Chúng tôi luôn sẵn sàng giúp bạn</p>
        </div>

        {activeQuickLinks.length > 0 && (
          <div className="flex gap-1 p-2 border-b border-border bg-muted/30">
            {activeQuickLinks.map((link) => (
              <a
                key={link.key}
                href={link.getUrl(quickContacts![link.key])}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  "flex-1 flex flex-col items-center gap-0.5 p-2 rounded-lg transition-all hover:scale-105 text-white text-center",
                  link.color
                )}
              >
                <span className="text-base">{link.icon}</span>
                <span className="text-[9px] font-medium leading-tight">{link.label}</span>
              </a>
            ))}
          </div>
        )}

        <div className="flex border-b border-border">
          <button
            onClick={() => setTab("contacts")}
            className={cn(
              "flex-1 text-xs font-medium py-2.5 transition-colors flex items-center justify-center gap-1.5",
              tab === "contacts" ? "text-primary border-b-2 border-primary bg-primary/5" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Globe className="h-3.5 w-3.5" />
            Liên hệ ({contacts.length})
          </button>
          {faqs.length > 0 && (
            <button
              onClick={() => setTab("faq")}
              className={cn(
                "flex-1 text-xs font-medium py-2.5 transition-colors flex items-center justify-center gap-1.5",
                tab === "faq" ? "text-primary border-b-2 border-primary bg-primary/5" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <HelpCircle className="h-3.5 w-3.5" />
              FAQ ({faqs.length})
            </button>
          )}
        </div>

        <ScrollArea className="max-h-[calc(70vh-180px)]">
          {tab === "contacts" && (
            <div className="p-3 space-y-2">
              {contacts.map((c: any) => (
                <a
                  key={c.id}
                  href={c.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-muted/80 transition-colors group"
                >
                  <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center shrink-0 overflow-hidden">
                    {c.icon_url ? (
                      <img src={c.icon_url} alt={c.title} className="w-7 h-7 object-contain" />
                    ) : (
                      <Globe className="h-4 w-4 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold group-hover:text-primary transition-colors">{c.title}</p>
                    <p className="text-[10px] text-muted-foreground truncate">{c.url}</p>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary shrink-0" />
                </a>
              ))}
            </div>
          )}

          {tab === "faq" && (
            <div className="p-3">
              <Accordion type="single" collapsible className="w-full">
                {faqs.map((f: any, i: number) => (
                  <AccordionItem key={f.id} value={f.id} className="border-b-0 mb-1">
                    <AccordionTrigger className="text-xs text-left hover:no-underline py-2 px-2 rounded-lg hover:bg-muted/50 [&[data-state=open]]:bg-muted/50">
                      <div className="flex items-center gap-2">
                        <span className="shrink-0 w-5 h-5 rounded-full bg-primary/10 text-primary text-[10px] font-bold flex items-center justify-center">
                          {i + 1}
                        </span>
                        <span className="line-clamp-2">{f.question}</span>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent className="px-2 pb-2">
                      <div className="pl-7 text-[11px] text-muted-foreground whitespace-pre-wrap leading-relaxed">
                        {f.answer}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          )}
        </ScrollArea>
      </div>

      <style>{`
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </>
  );
}

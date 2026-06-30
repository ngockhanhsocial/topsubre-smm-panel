import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Globe, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import AiSupportChat from "@/components/AiSupportChat";

export default function Support() {
  const [tab, setTab] = useState<"contacts" | "ai">("contacts");
  const { data: contacts = [] } = useQuery({
    queryKey: ["public-contacts"],
    queryFn: async () => {
      const { data } = await supabase.from("contact_links").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
  });

  const { data: aiVisible = true } = useQuery({
    queryKey: ["ai-support-visible"],
    queryFn: async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "ai_support_visible")
        .maybeSingle();
      // Default to true if no setting found
      if (!data) return true;
      return data.value !== "false";
    },
    staleTime: 60000,
  });

  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6 max-w-4xl mx-auto">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold">Liên hệ và hỗ trợ</h1>
          <p className="text-sm text-muted-foreground">Các kênh liên hệ hỗ trợ của chúng tôi</p>
        </div>

        {/* Tabs */}
        {aiVisible && (
          <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
            <button
              onClick={() => setTab("contacts")}
              className={cn(
                "px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2",
                tab === "contacts" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Globe className="h-4 w-4" />
              Liên hệ
            </button>
            <button
              onClick={() => setTab("ai")}
              className={cn(
                "px-4 py-2 rounded-md text-sm font-medium transition-all flex items-center gap-2",
                tab === "ai" ? "bg-background shadow text-foreground" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Sparkles className="h-4 w-4" />
              AI Hỗ trợ
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">New</Badge>
            </button>
          </div>
        )}

        {tab === "contacts" && (
          <>
            {contacts.length === 0 ? (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <Globe className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Chưa có thông tin liên hệ nào</p>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {contacts.map((c: any) => (
                  <a
                    key={c.id}
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group block"
                  >
                    <Card className="transition-all hover:shadow-md hover:border-primary/30 group-hover:-translate-y-0.5">
                      <CardContent className="p-4 flex items-center gap-4">
                        <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center shrink-0 overflow-hidden">
                          {c.icon_url ? (
                            <img src={c.icon_url} alt={c.title} className="w-10 h-10 object-contain" />
                          ) : (
                            <Globe className="h-5 w-5 text-muted-foreground" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm group-hover:text-primary transition-colors">{c.title}</p>
                          <p className="text-xs text-muted-foreground truncate mt-0.5">{c.url}</p>
                        </div>
                        <ExternalLink className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                      </CardContent>
                    </Card>
                  </a>
                ))}
              </div>
            )}
          </>
        )}

        {tab === "ai" && aiVisible && (
          <Card>
            <CardContent className="p-0 overflow-hidden rounded-lg">
              <AiSupportChat />
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}

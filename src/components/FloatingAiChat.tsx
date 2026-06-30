import { useState, lazy, Suspense } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { X, Sparkles, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";

const AiSupportChat = lazy(() => import("@/components/AiSupportChat"));

export default function FloatingAiChat() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();

  const { data: aiVisible = true } = useQuery({
    queryKey: ["ai-support-visible-floating"],
    queryFn: async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("value")
        .eq("key", "ai_support_visible")
        .maybeSingle();
      if (!data) return true;
      return data.value !== "false";
    },
    staleTime: 60000,
  });

  if (!aiVisible) return null;

  return (
    <>
      {/* Floating AI Chat Button - positioned above the support widget */}
      <div className="fixed bottom-20 right-5 z-50">
        <button
          onClick={() => setOpen(!open)}
          className={cn(
            "w-11 h-11 rounded-full shadow-lg flex items-center justify-center transition-all duration-300 hover:scale-110",
            open
              ? "bg-muted text-muted-foreground"
              : "bg-primary text-primary-foreground"
          )}
          title="AI Hỗ trợ"
        >
          {open ? <X className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
        </button>
      </div>

      {/* Chat Panel */}
      <div
        className={cn(
          "fixed bottom-[8.5rem] right-5 z-50 w-[370px] max-h-[70vh] rounded-2xl border border-border bg-card shadow-2xl transition-all duration-300 origin-bottom-right overflow-hidden flex flex-col",
          open ? "scale-100 opacity-100" : "scale-75 opacity-0 pointer-events-none"
        )}
      >
        <Suspense
          fallback={
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          }
        >
          <AiSupportChat />
        </Suspense>
      </div>
    </>
  );
}

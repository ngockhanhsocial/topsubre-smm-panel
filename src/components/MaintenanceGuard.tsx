import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Shield } from "lucide-react";

interface Props {
  children: React.ReactNode;
}

export default function MaintenanceGuard({ children }: Props) {
  const { isAdmin } = useAuth();

  const { data: settings } = useQuery({
    queryKey: ["maintenance-check"],
    queryFn: async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("key, value")
        .in("key", ["maintenance_mode", "maintenance_message"]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 30000,
  });

  if (settings?.maintenance_mode === "true" && !isAdmin) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-6">
        <div className="text-center max-w-md space-y-6">
          <div className="mx-auto w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center">
            <Shield className="h-10 w-10 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold mb-2">🔧 Đang bảo trì</h1>
            <p className="text-muted-foreground">
              {settings.maintenance_message || "Website đang bảo trì, vui lòng quay lại sau."}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

import { getClientIp } from "@/lib/getClientIp";
import { useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type AdminPermission =
  | "view_dashboard" | "view_orders" | "manage_orders"
  | "view_tickets" | "manage_tickets" | "view_users" | "manage_users"
  | "view_services" | "manage_services" | "view_transactions" | "manage_transactions"
  | "view_notifications" | "manage_notifications" | "manage_settings"
  | "manage_security" | "manage_roles" | "view_audit_logs";

export function useAdminPermissions() {
  const { user, isAdmin } = useAuth();

  const checkPermission = useCallback(async (permission: AdminPermission): Promise<boolean> => {
    if (!user) return false;
    // Super admin (has 'admin' role) always has all permissions
    if (isAdmin) return true;
    
    const { data } = await supabase.rpc("has_admin_permission", {
      _user_id: user.id,
      _permission: permission,
    });
    return !!data;
  }, [user, isAdmin]);

  const logAction = useCallback(async (
    action: string,
    targetType: string = "",
    targetId: string = "",
    details: Record<string, any> = {}
  ) => {
    if (!user) return;
    try {
      const ip = await getClientIp();
      
      await supabase.from("admin_audit_logs").insert({
        admin_id: user.id,
        action,
        target_type: targetType,
        target_id: targetId,
        details,
        ip_address: ip,
      } as any);
    } catch {
      // Silent fail - don't block admin operations
    }
  }, [user]);

  return { checkPermission, logAction };
}

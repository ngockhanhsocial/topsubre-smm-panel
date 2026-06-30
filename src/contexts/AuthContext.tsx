import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";

type AdminRole = "admin" | "manager" | "staff" | null;

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  adminRole: AdminRole;
  profile: any | null;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  isStaff: false,
  adminRole: null,
  profile: null,
  signOut: async () => {},
  refreshProfile: async () => {},
});

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return context;
};

async function sendLoginAlert(userId: string, accessToken: string) {
  try {
    const { getClientIp } = await import("@/lib/getClientIp");
    const ip = await getClientIp();

    const now = new Date().toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });

    await supabase.from("login_logs").insert({
      user_id: userId,
      ip_address: ip,
      user_agent: navigator.userAgent,
      status: "success",
    });

    const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
    if (!projectId) {
      console.warn("VITE_SUPABASE_PROJECT_ID is not configured");
      return;
    }

    await fetch(
      `https://${projectId}.supabase.co/functions/v1/telegram-bot`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          action: "login_alert",
          user_id: userId,
          ip,
          user_agent: navigator.userAgent,
          timestamp: now,
        }),
      }
    ).catch((error) => {
      console.warn("Failed to send login alert:", error);
    });
  } catch (error) {
    console.warn("Error in sendLoginAlert:", error);
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole>(null);
  const [profile, setProfile] = useState<any | null>(null);

  const fetchProfile = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("user_id", userId)
        .single();

      if (error) {
        console.error("Error fetching profile:", error);
        return;
      }

      setProfile(data);
    } catch (error) {
      console.error("Exception in fetchProfile:", error);
    }
  }, []);

  // Realtime listener for profile changes (balance updates)
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel(`profile-realtime-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "profiles",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          setProfile((prev: any) =>
            prev ? { ...prev, ...payload.new } : payload.new
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  const checkRoles = useCallback(async (userId: string) => {
    try {
      // Check admin role
      const { data: isAdminData, error: adminError } = await supabase.rpc(
        "has_role",
        { _user_id: userId, _role: "admin" }
      );

      if (adminError) {
        console.error("Error checking admin role:", adminError);
        setAdminRole(null);
        setIsStaff(false);
        setIsAdmin(false);
        return;
      }

      if (isAdminData) {
        setIsAdmin(true);
        setAdminRole("admin");
        setIsStaff(true);
        return;
      }

      setIsAdmin(false);

      // Check manager
      const { data: isManagerData, error: managerError } = await supabase.rpc(
        "has_role",
        { _user_id: userId, _role: "manager" }
      );

      if (managerError) {
        console.error("Error checking manager role:", managerError);
      }

      if (isManagerData) {
        setAdminRole("manager");
        setIsStaff(true);
        return;
      }

      // Check staff
      const { data: isStaffData, error: staffError } = await supabase.rpc(
        "has_role",
        { _user_id: userId, _role: "staff" }
      );

      if (staffError) {
        console.error("Error checking staff role:", staffError);
      }

      if (isStaffData) {
        setAdminRole("staff");
        setIsStaff(true);
        return;
      }

      setAdminRole(null);
      setIsStaff(false);
    } catch (error) {
      console.error("Exception in checkRoles:", error);
      setAdminRole(null);
      setIsStaff(false);
      setIsAdmin(false);
    }
  }, []);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, newSession) => {
        try {
          setSession(newSession);
          setUser(newSession?.user ?? null);

          if (newSession?.user) {
            // Use Promise.resolve to ensure these run after state updates
            Promise.resolve().then(() => {
              fetchProfile(newSession.user.id);
              checkRoles(newSession.user.id);
            });

            if (event === "SIGNED_IN") {
              const alertKey = `login_alert_sent_${newSession.user.id}`;
              if (!sessionStorage.getItem(alertKey)) {
                sessionStorage.setItem(alertKey, "1");
                sendLoginAlert(newSession.user.id, newSession.access_token);

                const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID;
                if (projectId) {
                  // Resolve IP first, then fire-and-forget the anti-fraud call
                  (async () => {
                    try {
                      const { getClientIp } = await import("@/lib/getClientIp");
                      const ip = await getClientIp();
                      await fetch(
                        `https://${projectId}.supabase.co/functions/v1/anti-fraud`,
                        {
                          method: "POST",
                          headers: {
                            "Content-Type": "application/json",
                            Authorization: `Bearer ${newSession.access_token}`,
                          },
                          body: JSON.stringify({
                            action: "check_login",
                            user_id: newSession.user.id,
                            ip_address: ip,
                          }),
                        }
                      );
                    } catch (error) {
                      console.warn("Anti-fraud check failed:", error);
                    }
                  })();
                }
              }
            }
          } else {
            setProfile(null);
            setIsAdmin(false);
            setIsStaff(false);
            setAdminRole(null);
          }

          setLoading(false);
        } catch (error) {
          console.error("Error in onAuthStateChange:", error);
          setLoading(false);
        }
      }
    );

    // Get initial session
    supabase.auth.getSession().then(({ data: { session: initialSession }, error }) => {
      try {
        if (error) {
          console.error("Error getting initial session:", error);
          setLoading(false);
          return;
        }

        setSession(initialSession);
        setUser(initialSession?.user ?? null);

        if (initialSession?.user) {
          fetchProfile(initialSession.user.id);
          checkRoles(initialSession.user.id);
        }

        setLoading(false);
      } catch (error) {
        console.error("Exception in getSession:", error);
        setLoading(false);
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [fetchProfile, checkRoles]);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setSession(null);
      setProfile(null);
      setIsAdmin(false);
      setIsStaff(false);
      setAdminRole(null);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

  const value: AuthContextType = {
    user,
    session,
    loading,
    isAdmin,
    isStaff,
    adminRole,
    profile,
    signOut,
    refreshProfile,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

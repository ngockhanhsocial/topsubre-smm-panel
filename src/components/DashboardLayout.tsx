import { useState, useEffect, useMemo, ReactNode } from "react";
import { safeHtml } from "@/lib/sanitize";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { ThemeToggle } from "@/components/ThemeToggle";
import NotificationBell from "@/components/NotificationBell";
import WebPushManager from "@/components/WebPushManager";
import OnboardingTour from "@/components/OnboardingTour";
import FloatingAiChat from "@/components/FloatingAiChat";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  LayoutDashboard, ShoppingCart, History, Wallet, User, LifeBuoy,
  Code, LogOut, Menu, X, Zap, Shield, Wrench, Home, CreditCard,
  MessageSquare, FileText, ChevronDown, ChevronRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { Platform, Category, Service, SiteSettingsMap, MenuItem, MenuItemHeader, ContactLink } from "@/types";

// Special menu keys that have custom rendering logic
const SUPPORT_KEY = "support";
const TOOLS_KEY = "tools";
const ADMIN_KEY = "admin";

// Sub-items inside "Liên Hệ Hỗ Trợ" group
const supportSubItems = [
  { label: "Tickets", href: "/tickets" },
];

// Tools sub-items for "Tiện Ích Miễn Phí"
const toolSubItems = [
  { label: "Get Link/UID", href: "/tools?tab=get-link-uid" },
  { label: "TwoFA Code", href: "/tools?tab=twofa" },
  { label: "Tool Edit Text", href: "/tools?tab=edit-text" },
  { label: "Check Token", href: "/tools?tab=check-token" },
  { label: "Check Live UID", href: "/tools?tab=check-live-uid" },
  { label: "Kiểm tra tên miền", href: "/tools?tab=domain-check" },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, isAdmin, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [menuExpanded, setMenuExpanded] = useState(true);
  const [supportExpanded, setSupportExpanded] = useState(false);
  const [toolsExpanded, setToolsExpanded] = useState(false);
  const [expandedPlatforms, setExpandedPlatforms] = useState<Set<string>>(new Set());
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const formatBalance = (balance: number) =>
    new Intl.NumberFormat("vi-VN").format(balance);

  // Fetch platforms, categories, services for sidebar
  const { data: platforms } = useQuery({
    queryKey: ["sidebar-platforms"],
    queryFn: async () => {
      const { data } = await supabase.from("platforms").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
  });

  const { data: categories } = useQuery({
    queryKey: ["sidebar-categories"],
    queryFn: async () => {
      const { data } = await supabase.from("categories").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
  });

  const { data: services } = useQuery({
    queryKey: ["sidebar-services"],
    queryFn: async () => {
      const { data } = await supabase.from("services").select("id, name, category_id, is_active, name_color").eq("is_active", true).order("sort_order");
      return data || [];
    },
  });

  // Fetch contact links for support submenu
  const { data: contactLinks } = useQuery({
    queryKey: ["sidebar-contacts"],
    queryFn: async () => {
      const { data } = await supabase.from("contact_links").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
    staleTime: 300000,
  });

  // Dynamic menu config from DB
  const { data: menuConfigRaw } = useQuery<MenuItem[]>({
    queryKey: ["menu-config"],
    queryFn: async () => {
      const { data } = await supabase.from("menu_config").select("*").order("sort_order");
      return (data as MenuItem[]) || [];
    },
    staleTime: 120000,
  });

  // Computed menu items: visible items sorted by sort_order, split into groups
  const dynamicMenuItems = useMemo((): {
    before: MenuItem[];
    after: MenuItem[];
    support: MenuItemHeader;
    tools: MenuItemHeader;
    admin: MenuItemHeader;
  } => {
    if (!menuConfigRaw || menuConfigRaw.length === 0) {
      // Fallback to defaults if no DB config
      return {
        before: [
          { menu_key: "home", label: "Trang chủ", icon: "🏠", href: "/dashboard", is_visible: true, sort_order: 1, created_at: new Date().toISOString() },
          { menu_key: "account", label: "Thông tin tài khoản", icon: "👤", href: "/account", is_visible: true, sort_order: 2, created_at: new Date().toISOString() },
          { menu_key: "deposit", label: "Nạp Tiền", icon: "🏦", href: "/deposit", is_visible: true, sort_order: 3, created_at: new Date().toISOString() },
        ],
        after: [
          { menu_key: "favorites", label: "Dịch vụ yêu thích", icon: "❤️", href: "/favorites", is_visible: true, sort_order: 5, created_at: new Date().toISOString() },
          { menu_key: "loyalty", label: "Điểm thưởng", icon: "⭐", href: "/loyalty", is_visible: true, sort_order: 6, created_at: new Date().toISOString() },
          { menu_key: "referral", label: "Giới thiệu bạn bè", icon: "🎁", href: "/referral", is_visible: true, sort_order: 7, created_at: new Date().toISOString() },
          { menu_key: "activity", label: "Nhật ký hoạt động", icon: "📋", href: "/activity-log", is_visible: true, sort_order: 8, created_at: new Date().toISOString() },
          { menu_key: "pricing", label: "Bảng giá & Cấp bậc", icon: "💰", href: "/pricing", is_visible: true, sort_order: 9, created_at: new Date().toISOString() },
          { menu_key: "status", label: "Trạng thái hệ thống", icon: "📡", href: "/status", is_visible: true, sort_order: 10, created_at: new Date().toISOString() },
          { menu_key: "api", label: "API Docs", icon: "🔗", href: "/api-docs", is_visible: true, sort_order: 11, created_at: new Date().toISOString() },
        ],
        support: { label: "Liên Hệ Hỗ Trợ", icon: "💬", visible: true },
        tools: { label: "Tiện Ích Miễn Phí", icon: "🛠️", visible: true },
        admin: { label: "Quản Trị Viên", icon: "🛡️", visible: true },
      };
    }
    const visible = menuConfigRaw.filter((m: MenuItem) => m.is_visible);
    const sorted = visible.sort((a: MenuItem, b: MenuItem) => a.sort_order - b.sort_order);
    
    const supportItem = menuConfigRaw.find((m: MenuItem) => m.menu_key === SUPPORT_KEY);
    const toolsItem = menuConfigRaw.find((m: MenuItem) => m.menu_key === TOOLS_KEY);
    const adminItem = menuConfigRaw.find((m: MenuItem) => m.menu_key === ADMIN_KEY);
    
    // Regular items (not support/tools/admin)
    const regularItems = sorted.filter((m: MenuItem) => ![SUPPORT_KEY, TOOLS_KEY, ADMIN_KEY].includes(m.menu_key));
    
    // Split regular items: before support and after support based on sort_order
    const supportOrder = supportItem?.sort_order ?? 4;
    const before = regularItems.filter((m: MenuItem) => m.sort_order < supportOrder);
    const after = regularItems.filter((m: MenuItem) => m.sort_order > supportOrder);
    
    return {
      before,
      after,
      support: { label: supportItem?.label || "Liên Hệ Hỗ Trợ", icon: supportItem?.icon || "💬", visible: supportItem?.is_visible ?? true },
      tools: { label: toolsItem?.label || "Tiện Ích Miễn Phí", icon: toolsItem?.icon || "🛠️", visible: toolsItem?.is_visible ?? true },
      admin: { label: adminItem?.label || "Quản Trị Viên", icon: adminItem?.icon || "🛡️", visible: adminItem?.is_visible ?? true },
    };
  }, [menuConfigRaw]);

  // Menu icon settings from admin
  const { data: menuSettings } = useQuery<SiteSettingsMap>({
    queryKey: ["menu-icon-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("key, value").or("key.like.menu_%,key.eq.logo_url,key.eq.header_display_mode,key.eq.site_name,key.eq.footer_text,key.eq.footer_copyright,key.eq.menu_text_color,key.eq.menu_active_bar_color,key.eq.menu_active_bg,key.eq.show_pricing_page");
      const map: SiteSettingsMap = {};
      (data || []).forEach((s: { key: string; value: string }) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 300000,
  });

  // Compute luminance to auto-pick text color
  const getContrastColor = (hex: string) => {
    const c = hex.replace("#", "");
    const r = parseInt(c.substring(0, 2), 16) / 255;
    const g = parseInt(c.substring(2, 4), 16) / 255;
    const b = parseInt(c.substring(4, 6), 16) / 255;
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    return luminance > 0.5 ? "#1e293b" : "#f1f5f9";
  };

  // Compute sidebar style from menu color settings
  const sidebarStyle = (() => {
    const mode = menuSettings?.menu_color_mode;
    const textColor = menuSettings?.menu_text_color;
    const activeColor = menuSettings?.menu_active_color || "#ff6b35";
    const activeBg = menuSettings?.menu_active_bg || "rgba(255,255,255,0.15)";

    let base: React.CSSProperties = {};
    if (mode === "light") base = { backgroundColor: "#ffffff", color: textColor || "#1e293b" };
    else if (mode === "dark") base = { backgroundColor: "#0f172a", color: textColor || "#e2e8f0" };
    else if (mode === "custom" && menuSettings?.menu_custom_color) {
      base = { backgroundColor: menuSettings.menu_custom_color, color: textColor || getContrastColor(menuSettings.menu_custom_color) };
    } else if (textColor) {
      base = { color: textColor };
    }

    return {
      style: Object.keys(base).length > 0 ? {
        ...base,
        "--menu-active-color": activeColor,
        "--menu-active-bg": activeBg,
        "--menu-active-bar": menuSettings?.menu_active_bar_color || activeColor,
      } as React.CSSProperties : undefined,
      hasCustom: Object.keys(base).length > 0,
    };
  })();

  // Realtime updates for sidebar service catalog
  useEffect(() => {
    const channel = supabase
      .channel("sidebar-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "platforms" }, () => queryClient.invalidateQueries({ queryKey: ["sidebar-platforms"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "categories" }, () => queryClient.invalidateQueries({ queryKey: ["sidebar-categories"] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "services" }, () => queryClient.invalidateQueries({ queryKey: ["sidebar-services"] }))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [queryClient]);

  const togglePlatform = (id: string) => {
    setExpandedPlatforms(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleCategory = (id: string) => {
    setExpandedCategories(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const getCategoriesForPlatform = (platformId: string) =>
    categories?.filter((c: Category) => c.platform_id === platformId) || [];

  const getServicesForCategory = (categoryId: string) =>
    services?.filter((s: Service) => s.category_id === categoryId) || [];

  // Platform icon map
  const platformIcons: Record<string, string> = {
    facebook: "📘",
    instagram: "📷",
    tiktok: "🎵",
    youtube: "▶️",
    telegram: "✈️",
    twitter: "🐦",
    shopee: "🛒",
    threads: "🔤",
  };

  const getPlatformIcon = (p: Platform): ReactNode => {
    if (p.logo_url) return <img src={p.logo_url} alt={p.name} className="w-5 h-5 rounded object-contain" />;
    if (p.icon) return <span className="text-base">{p.icon}</span>;
    const slug = p.slug?.toLowerCase() || p.name?.toLowerCase();
    return <span className="text-base">{platformIcons[slug] || "🌐"}</span>;
  };

  const renderMenuLink = (item: { label: string; href: string; settingKey?: string; badge?: string }, customIcon?: string) => {
    const isActive = location.pathname === item.href;
    return (
      <Link
        key={item.href}
        to={item.href}
        onClick={() => setSidebarOpen(false)}
        className={cn(
          "flex items-center gap-3 px-5 py-3 text-sm font-medium transition-all relative",
          isActive
            ? "font-bold"
            : "opacity-80 hover:opacity-100 hover:bg-white/5"
        )}
        style={isActive && sidebarStyle.hasCustom ? {
          backgroundColor: "var(--menu-active-bg, rgba(255,255,255,0.15))",
          borderRight: "3px solid var(--menu-active-bar, #ff6b35)",
        } : undefined}
      >
        {customIcon ? (
          <span className="text-base w-5 text-center">{customIcon}</span>
        ) : (
          <span className="text-xs opacity-60">•</span>
        )}
        <span>{item.label}</span>
        {item.badge && (
          <span className="ml-auto text-sm">{item.badge}</span>
        )}
      </Link>
    );
  };

  return (
    <div className="min-h-screen bg-background flex">
      <OnboardingTour />
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-72 bg-sidebar text-sidebar-foreground transform transition-transform duration-200 lg:translate-x-0 lg:static lg:shrink-0 flex flex-col",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
        style={sidebarStyle.style}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-sidebar-border">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            {menuSettings?.logo_url && menuSettings?.header_display_mode === "logo" ? (
              <img src={menuSettings.logo_url} alt="Logo" className="h-8 w-auto rounded-lg" />
            ) : (
              <>
                <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                  <Home className="h-4 w-4 text-primary-foreground" />
                </div>
                <span className="font-bold text-sm">{menuSettings?.site_name || "Quản Lý Chung"}</span>
              </>
            )}
          </Link>
          <div className="flex items-center gap-1">
            <button onClick={() => setMenuExpanded(!menuExpanded)} className="p-1 rounded hover:bg-sidebar-accent">
              {menuExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </button>
            <Button variant="ghost" size="icon" className="lg:hidden h-8 w-8 text-sidebar-foreground hover:bg-sidebar-accent" onClick={() => setSidebarOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <ScrollArea className="flex-1">
          {/* Main menu - collapsible */}
          {menuExpanded && (
            <div className="py-2 border-b border-sidebar-border/30">
              {/* Dynamic menu items BEFORE support */}
              {dynamicMenuItems.before.map((item: MenuItem) => {
                const customIcon = menuSettings?.[`menu_icon_${item.menu_key}`] || item.icon;
                return renderMenuLink({ label: item.label, href: item.href || "", settingKey: "" }, customIcon);
              })}

              {/* Liên Hệ Hỗ Trợ - collapsible group (if visible) */}
              {dynamicMenuItems.support.visible && (
                <>
                  <button
                    onClick={() => setSupportExpanded(!supportExpanded)}
                    className={cn(
                      "w-full flex items-center gap-3 px-5 py-3 text-sm font-medium transition-all relative",
                      (supportExpanded || ["/support", "/tickets"].includes(location.pathname))
                        ? "font-bold"
                        : "opacity-80 hover:opacity-100 hover:bg-white/5"
                    )}
                    style={(supportExpanded || ["/support", "/tickets"].includes(location.pathname)) && sidebarStyle.hasCustom ? {
                      backgroundColor: "var(--menu-active-bg, rgba(255,255,255,0.15))",
                      borderRight: "3px solid var(--menu-active-bar, #ff6b35)",
                    } : undefined}
                  >
                    <span className="text-base w-5 text-center">{dynamicMenuItems.support.icon}</span>
                    <span className="flex-1 text-left">{dynamicMenuItems.support.label}</span>
                    {supportExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 opacity-60" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 opacity-60" />
                    )}
                  </button>

                  {supportExpanded && (
                    <div className="bg-white/5">
                      {(contactLinks || []).map((contact: ContactLink) => (
                        <a
                          key={contact.id}
                          href={contact.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-3 pl-10 pr-5 py-2.5 text-sm opacity-80 hover:opacity-100 hover:bg-white/5 transition-all"
                        >
                          {contact.icon ? (
                            <img src={contact.icon} alt="" className="w-5 h-5 rounded object-contain" />
                          ) : (
                            <LifeBuoy className="h-4 w-4" />
                          )}
                          <span>{contact.title}</span>
                        </a>
                      ))}
                      {supportSubItems.map((sub) => (
                        <Link
                          key={sub.href}
                          to={sub.href}
                          onClick={() => setSidebarOpen(false)}
                          className={cn(
                            "flex items-center gap-3 pl-10 pr-5 py-2.5 text-sm transition-all",
                            location.pathname === sub.href
                              ? "font-bold opacity-100"
                              : "opacity-80 hover:opacity-100 hover:bg-white/5"
                          )}
                        >
                          <span className="text-xs opacity-60">•</span>
                          <span>{sub.label}</span>
                        </Link>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* Dynamic menu items AFTER support */}
              {dynamicMenuItems.after.map((item: MenuItem) => {
                const customIcon = menuSettings?.[`menu_icon_${item.menu_key}`] || item.icon;
                return renderMenuLink({ label: item.label, href: item.href || "", settingKey: "" }, customIcon);
              })}

              {/* Admin link (if visible and user is admin) */}
              {isAdmin && dynamicMenuItems.admin.visible && (
                <Link
                  to="/admin"
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-5 py-3 text-sm font-medium transition-all",
                    location.pathname.startsWith("/admin")
                      ? "font-bold"
                      : "opacity-80 hover:opacity-100 hover:bg-white/5"
                  )}
                  style={location.pathname.startsWith("/admin") && sidebarStyle.hasCustom ? {
                    backgroundColor: "var(--menu-active-bg, rgba(255,255,255,0.15))",
                    borderRight: "3px solid var(--menu-active-bar, #ff6b35)",
                  } : undefined}
                >
                  <span className="text-base w-5 text-center">{dynamicMenuItems.admin.icon}</span>
                  <span>{dynamicMenuItems.admin.label}</span>
                </Link>
              )}
            </div>
          )}

          {/* Service catalog */}
          <div className="py-3">
            <div className="px-4 mb-2">
              <p className="text-xs font-bold uppercase tracking-wider text-sidebar-foreground/50">Danh sách dịch vụ</p>
            </div>

            {platforms?.map((platform: Platform) => {
              const platformCats = getCategoriesForPlatform(platform.id);
              const isExpanded = expandedPlatforms.has(platform.id);

              return (
                <div key={platform.id}>
                  <button
                    onClick={() => togglePlatform(platform.id)}
                    className={cn(
                      "w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium transition-all hover:bg-sidebar-accent",
                      isExpanded && "bg-sidebar-accent/50"
                    )}
                  >
                    {getPlatformIcon(platform)}
                    <span className="flex-1 text-left">{platform.name}</span>
                    {isExpanded ? (
                      <ChevronDown className="h-3.5 w-3.5 opacity-50" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 opacity-50" />
                    )}
                  </button>

                  {isExpanded && platformCats.map((cat: Category) => {
                    const catServices = getServicesForCategory(cat.id);
                    const isCatExpanded = expandedCategories.has(cat.id);

                    return (
                      <div key={cat.id}>
                        <button
                          onClick={() => {
                            toggleCategory(cat.id);
                            // Navigate to services with this category selected
                            navigate(`/services?platform=${platform.id}&category=${cat.id}`);
                            setSidebarOpen(false);
                          }}
                          className={cn(
                            "w-full flex items-center gap-2.5 pl-8 pr-4 py-2 text-sm transition-all hover:bg-sidebar-accent",
                            isCatExpanded && "bg-sidebar-accent/30 font-medium"
                          )}
                        >
                          <span className="text-sm">{cat.icon || "📁"}</span>
                          <span className="flex-1 text-left text-sidebar-foreground/90">{cat.name}</span>
                          {isCatExpanded ? (
                            <ChevronDown className="h-3 w-3 opacity-40" />
                          ) : (
                            <ChevronRight className="h-3 w-3 opacity-40" />
                          )}
                        </button>

                        {isCatExpanded && catServices.map((svc: Service) => (
                          <Link
                            key={svc.id}
                            to={`/services?platform=${platform.id}&category=${cat.id}&service=${svc.id}`}
                            onClick={() => setSidebarOpen(false)}
                            className="flex items-center gap-2 pl-12 pr-4 py-1.5 text-xs hover:bg-sidebar-accent/40 transition-all"
                          >
                            <span className="text-[10px]">•</span>
                            <span className="truncate" style={svc.name_color ? { color: svc.name_color } : undefined}>
                              {svc.name}
                            </span>
                          </Link>
                        ))}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>

          {/* Tiện Ích Miễn Phí - expandable group at bottom (if visible) */}
          {dynamicMenuItems.tools.visible && (
          <div className="border-t border-sidebar-border/30 py-2">
            <button
              onClick={() => setToolsExpanded(!toolsExpanded)}
              className={cn(
                "w-full flex items-center gap-3 px-5 py-3 text-sm font-medium transition-all relative",
                (toolsExpanded || location.pathname === "/tools")
                  ? "font-bold"
                  : "opacity-80 hover:opacity-100 hover:bg-white/5"
              )}
              style={(toolsExpanded || location.pathname === "/tools") && sidebarStyle.hasCustom ? {
                backgroundColor: "var(--menu-active-bg, rgba(255,255,255,0.15))",
                borderRight: "3px solid var(--menu-active-bar, #ff6b35)",
              } : undefined}
            >
              <span className="text-base w-5 text-center">{dynamicMenuItems.tools.icon}</span>
              <span className="flex-1 text-left">{dynamicMenuItems.tools.label}</span>
              {toolsExpanded ? (
                <ChevronDown className="h-3.5 w-3.5 opacity-60" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 opacity-60" />
              )}
            </button>

            {toolsExpanded && (
              <div className="bg-white/5">
                {toolSubItems.map((sub) => {
                  const isActive = location.pathname === "/tools" && location.search.includes(sub.href.split("?")[1] || "");
                  return (
                    <Link
                      key={sub.href}
                      to={sub.href}
                      onClick={() => setSidebarOpen(false)}
                      className={cn(
                        "flex items-center gap-3 pl-10 pr-5 py-2.5 text-sm transition-all",
                        isActive
                          ? "font-bold opacity-100"
                          : "opacity-80 hover:opacity-100 hover:bg-white/5"
                      )}
                      style={isActive && sidebarStyle.hasCustom ? {
                        backgroundColor: "var(--menu-active-bg, rgba(255,255,255,0.15))",
                      } : undefined}
                    >
                      <span className="text-xs opacity-60">•</span>
                      <span>{sub.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </ScrollArea>

        {/* Bottom section: Nạp tiền + Đăng xuất */}
        <div className="border-t border-sidebar-border">
          {/* User info */}
          <div className="px-4 py-3 flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
              <User className="h-4 w-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate">{profile?.username || "User"}</p>
              <p className="text-[10px] text-sidebar-foreground/50 truncate">{user?.email}</p>
            </div>
          </div>

          {/* Logout button */}
          <div className="px-3 pb-3">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-3 text-sm font-medium text-sidebar-foreground/70 hover:text-destructive hover:bg-destructive/10 h-10"
              onClick={handleSignOut}
            >
              <LogOut className="h-4 w-4" />
              Đăng xuất
            </Button>
          </div>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="lg:hidden shrink-0 h-8 w-8" onClick={() => setSidebarOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            {/* Mobile balance */}
            <div className="lg:hidden">
              <p className="text-[10px] text-muted-foreground leading-none">Số dư</p>
              <p className="text-sm font-bold text-primary">{formatBalance(profile?.balance || 0)} đ</p>
            </div>
          </div>
          <div className="hidden lg:block flex-1" />
          <div className="flex items-center gap-1 shrink-0">
            <NotificationBell />
            <WebPushManager />
            <ThemeToggle />
            <Link to="/account">
              <Button variant="ghost" size="icon" className="h-8 w-8">
                <User className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </header>
        <main className="flex-1 p-3 sm:p-4 md:p-6 overflow-x-hidden">{children}</main>
        {/* Footer */}
        <footer className="border-t border-border bg-muted/30 px-4 py-3 text-center">
          {menuSettings?.footer_text && (
            <p className="text-xs text-muted-foreground mb-1" dangerouslySetInnerHTML={safeHtml(menuSettings.footer_text)} />
          )}
          <p className="text-[11px] text-muted-foreground/70">
            {menuSettings?.footer_copyright || `© ${new Date().getFullYear()} ${menuSettings?.site_name || "SMM Panel"}. All rights reserved.`}
          </p>
        </footer>
      </div>
      <FloatingAiChat />
    </div>
  );
}

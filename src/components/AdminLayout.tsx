import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { ThemeToggle } from "@/components/ThemeToggle";
import NotificationBell from "@/components/NotificationBell";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  LayoutDashboard, Users, ShoppingCart, Settings,
  LifeBuoy, LogOut, Menu, X, Shield, ArrowLeft, Package,
  Wallet, Bell, Gift, User, Crown, Megaphone, ShieldAlert, Tag,
  ChevronLeft, Zap, ScrollText, TrendingUp, Server, FileText, Globe, Sparkles, AlertTriangle,
  Plug, LayoutGrid
} from "lucide-react";
import { cn } from "@/lib/utils";

interface NavGroup {
  title: string;
  items: { label: string; href: string; icon: React.ElementType; badge?: string }[];
}

const navGroups: NavGroup[] = [
  {
    title: "Tổng quan",
    items: [
      { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
      { label: "Báo cáo", href: "/admin/reports", icon: TrendingUp },
      { label: "Thống kê NCC", href: "/admin/provider-stats", icon: Server },
    ],
  },
  {
    title: "SMM Panel",
    items: [
      { label: "Dịch vụ", href: "/admin/services", icon: Package },
      { label: "Đơn hàng", href: "/admin/orders", icon: ShoppingCart },
      { label: "Nhà cung cấp API", href: "/admin/settings?tab=providers", icon: Plug },
      { label: "Cài đặt SMM", href: "/admin/settings?tab=smm_panel", icon: LayoutGrid },
    ],
  },
  {
    title: "Quản lý",
    items: [
      { label: "Người dùng", href: "/admin/users", icon: Users },
      { label: "Giao dịch", href: "/admin/transactions", icon: Wallet },
    ],
  },
  {
    title: "Marketing",
    items: [
      { label: "Khuyến mãi", href: "/admin/promotions", icon: Gift },
      { label: "Flash Sale", href: "/admin/flash-sales", icon: Zap },
      { label: "Mã giảm giá", href: "/admin/gift-codes", icon: Tag },
      { label: "Điểm thưởng", href: "/admin/loyalty", icon: Crown },
      { label: "Cấp bậc", href: "/admin/ranks", icon: Crown },
      { label: "Referral", href: "/admin/referrals", icon: Users },
    ],
  },
  {
    title: "Hỗ trợ",
    items: [
      { label: "Thông báo", href: "/admin/notifications", icon: Bell },
      { label: "Tickets", href: "/admin/tickets", icon: LifeBuoy },
      { label: "Blog", href: "/admin/blog", icon: FileText },
      { label: "Landing Pages", href: "/admin/landing-pages", icon: Globe },
      { label: "Nhật ký HĐ", href: "/admin/activity-log", icon: ScrollText },
      { label: "Liên hệ & Hỗ trợ", href: "/admin/support", icon: Megaphone },
    ],
  },
  {
    title: "Hệ thống",
    items: [
      { label: "Phân quyền", href: "/admin/roles", icon: Crown },
      { label: "Audit Log", href: "/admin/audit-log", icon: ScrollText },
      { label: "Status Page", href: "/admin/status-page", icon: Shield },
      { label: "Bảo mật", href: "/admin/security", icon: ShieldAlert },
      { label: "Cài đặt", href: "/admin/settings", icon: Settings },
      { label: "Cập nhật", href: "/admin/changelog", icon: Sparkles, badge: "New" },
    ],
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, profile, signOut, adminRole } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    navigate("/auth");
  };

  const isActive = (href: string) => {
    if (href.includes("?")) {
      return location.pathname + location.search === href;
    }
    return href === "/admin" ? location.pathname === "/admin" : location.pathname.startsWith(href);
  };

  const sidebarWidth = collapsed ? "w-[68px]" : "w-72";

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 bg-sidebar text-sidebar-foreground transform transition-all duration-300 lg:translate-x-0 lg:static lg:shrink-0 flex flex-col border-r border-sidebar-border",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          sidebarWidth
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between px-4 h-14 border-b border-sidebar-border shrink-0">
          <Link to="/admin" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-md shrink-0">
              <Zap className="h-4 w-4 text-primary-foreground" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <span className="font-bold text-sm block leading-tight truncate">Admin Panel</span>
                <span className="text-[10px] text-sidebar-foreground/40 leading-tight">Quản trị hệ thống</span>
              </div>
            )}
          </Link>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:flex p-1.5 rounded-md hover:bg-sidebar-accent transition-colors"
            >
              <ChevronLeft className={cn("h-4 w-4 transition-transform duration-300", collapsed && "rotate-180")} />
            </button>
            <Button variant="ghost" size="icon" className="lg:hidden h-8 w-8 text-sidebar-foreground hover:bg-sidebar-accent" onClick={() => setSidebarOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Profile */}
      {!collapsed && (
          <div className="px-3 py-3 border-b border-sidebar-border shrink-0">
            <div className="flex items-center gap-3 p-2 rounded-lg bg-sidebar-accent/50">
              <Avatar className="h-9 w-9 border border-primary/20 shrink-0">
                <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                  {profile?.username?.charAt(0)?.toUpperCase() || "A"}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{profile?.username || "Admin"}</p>
                <div className="flex items-center gap-1.5">
                  <span className={cn("w-1.5 h-1.5 rounded-full", adminRole === "admin" ? "bg-emerald-400" : adminRole === "manager" ? "bg-blue-400" : "bg-amber-400")} />
                  <span className="text-[10px] text-sidebar-foreground/50">
                    {adminRole === "admin" ? "Super Admin" : adminRole === "manager" ? "Manager" : adminRole === "staff" ? "Staff" : "User"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {collapsed && (
          <div className="flex justify-center py-3 border-b border-sidebar-border shrink-0">
            <Avatar className="h-8 w-8 border border-primary/20">
              <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                {profile?.username?.charAt(0)?.toUpperCase() || "A"}
              </AvatarFallback>
            </Avatar>
          </div>
        )}

        {/* Navigation */}
        <ScrollArea className="flex-1 py-2">
          <nav className="space-y-1">
            {navGroups.map((group) => (
              <div key={group.title} className="px-3">
                {!collapsed && (
                  <p className="text-[10px] font-semibold uppercase tracking-widest text-sidebar-foreground/30 px-2 pt-3 pb-1.5">
                    {group.title}
                  </p>
                )}
                {collapsed && <Separator className="my-2 bg-sidebar-border" />}
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <Link
                        key={item.href}
                        to={item.href}
                        onClick={() => setSidebarOpen(false)}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          "flex items-center gap-2.5 rounded-lg text-[13px] font-medium transition-all duration-150",
                          collapsed ? "justify-center p-2.5" : "px-3 py-2",
                          active
                            ? "bg-primary/10 text-primary shadow-sm"
                            : "text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground"
                        )}
                      >
                        <item.icon className={cn("h-4 w-4 shrink-0", active && "text-primary")} />
                        {!collapsed && <span className="truncate">{item.label}</span>}
                        {!collapsed && item.badge && (
                          <span className="ml-auto text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full font-semibold">
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>

          {/* Back to user */}
          <div className="px-3 pt-4">
            {!collapsed && <Separator className="mb-3 bg-sidebar-border" />}
            <Link
              to="/dashboard"
              onClick={() => setSidebarOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-lg text-[13px] font-medium text-sidebar-foreground/50 hover:bg-sidebar-accent hover:text-sidebar-foreground transition-all",
                collapsed ? "justify-center p-2.5" : "px-3 py-2"
              )}
              title={collapsed ? "Về User Panel" : undefined}
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              {!collapsed && <span>Về User Panel</span>}
            </Link>
          </div>
        </ScrollArea>

        {/* Logout */}
        <div className="p-3 border-t border-sidebar-border shrink-0">
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "w-full gap-2 text-xs text-sidebar-foreground/50 hover:text-destructive hover:bg-destructive/10 transition-colors",
              collapsed ? "justify-center px-0" : "justify-start"
            )}
            onClick={handleSignOut}
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && "Đăng xuất"}
          </Button>
        </div>
      </aside>

      {/* Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main */}
      <div className="flex-1 flex flex-col min-h-screen min-w-0">
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-md h-14 flex items-center justify-between px-4 sm:px-6 shrink-0">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden shrink-0 h-9 w-9" onClick={() => setSidebarOpen(true)}>
              <Menu className="h-5 w-5" />
            </Button>
            {/* Breadcrumb-like page indicator */}
            <div className="hidden sm:flex items-center gap-2 text-sm">
              <Shield className="h-4 w-4 text-primary" />
              <span className="font-semibold text-foreground">Admin</span>
              <span className="text-muted-foreground/50">/</span>
              <span className="text-muted-foreground capitalize">
                {location.pathname === "/admin" ? "Dashboard" :
                  navGroups.flatMap(g => g.items).find(i => isActive(i.href))?.label || ""}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <NotificationBell />
            <ThemeToggle />
            <Separator orientation="vertical" className="h-6 mx-1 hidden sm:block" />
            <Link to="/account">
              <Button variant="ghost" size="icon" className="h-9 w-9">
                <User className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 overflow-x-hidden">{children}</main>
      </div>
    </div>
  );
}

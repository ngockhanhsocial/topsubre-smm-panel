import { useEffect, useState, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandSeparator,
} from "@/components/ui/command";
import {
  LayoutDashboard, ShoppingCart, Wallet, User, LifeBuoy,
  Code, Wrench, Home, CreditCard, MessageSquare, FileText,
  BarChart3, Heart, Users, Shield, Settings, Gift, Bell,
  Activity, Globe, Search, Star,
} from "lucide-react";

const userPages = [
  { label: "Trang chủ", href: "/", icon: Home },
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Dịch vụ", href: "/services", icon: ShoppingCart },
  { label: "Nạp tiền", href: "/deposit", icon: Wallet },
  { label: "Thống kê", href: "/statistics", icon: BarChart3 },
  { label: "Tickets", href: "/tickets", icon: MessageSquare },
  { label: "Tài khoản", href: "/account", icon: User },
  { label: "API Docs", href: "/api-docs", icon: Code },
  { label: "Hỗ trợ", href: "/support", icon: LifeBuoy },
  { label: "Công cụ", href: "/tools", icon: Wrench },
  { label: "Bảng giá", href: "/pricing", icon: CreditCard },
  { label: "Giới thiệu", href: "/referral", icon: Users },
  { label: "Yêu thích", href: "/favorites", icon: Heart },
  { label: "Điểm thưởng", href: "/loyalty", icon: Star },
  { label: "Blog", href: "/blog", icon: FileText },
  { label: "Nhật ký", href: "/activity-log", icon: FileText },
  { label: "Trạng thái", href: "/status", icon: Globe },
];

const adminPages = [
  { label: "Admin Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Quản lý Users", href: "/admin/users", icon: Users },
  { label: "Quản lý Dịch vụ", href: "/admin/services", icon: ShoppingCart },
  { label: "Quản lý Đơn hàng", href: "/admin/orders", icon: ShoppingCart },
  { label: "Quản lý Tickets", href: "/admin/tickets", icon: MessageSquare },
  { label: "Giao dịch", href: "/admin/transactions", icon: Wallet },
  { label: "Khuyến mãi", href: "/admin/promotions", icon: Gift },
  { label: "Thông báo", href: "/admin/notifications", icon: Bell },
  { label: "Cấp bậc", href: "/admin/ranks", icon: Activity },
  { label: "Bảo mật", href: "/admin/security", icon: Shield },
  { label: "Gift Codes", href: "/admin/gift-codes", icon: Gift },
  { label: "Referrals", href: "/admin/referrals", icon: Users },
  { label: "Cài đặt", href: "/admin/settings", icon: Settings },
  { label: "Điểm thưởng", href: "/admin/loyalty", icon: Star },
  { label: "Blog", href: "/admin/blog", icon: FileText },
  { label: "Flash Sale", href: "/admin/flash-sales", icon: Activity },
  { label: "Báo cáo doanh thu", href: "/admin/reports", icon: Activity },
  { label: "Thống kê NCC", href: "/admin/provider-stats", icon: Shield },
];

export default function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAdmin } = useAuth();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const handleSelect = (href: string) => {
    setOpen(false);
    navigate(href);
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder="Tìm kiếm trang... (Ctrl+K)" />
      <CommandList>
        <CommandEmpty>Không tìm thấy kết quả.</CommandEmpty>
        <CommandGroup heading="Trang">
          {userPages.map((p) => (
            <CommandItem
              key={p.href}
              value={p.label}
              onSelect={() => handleSelect(p.href)}
              className="gap-2"
            >
              <p.icon className="h-4 w-4 text-muted-foreground" />
              <span>{p.label}</span>
              {location.pathname === p.href && (
                <span className="ml-auto text-xs text-primary">●</span>
              )}
            </CommandItem>
          ))}
        </CommandGroup>
        {isAdmin && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Admin">
              {adminPages.map((p) => (
                <CommandItem
                  key={p.href}
                  value={p.label}
                  onSelect={() => handleSelect(p.href)}
                  className="gap-2"
                >
                  <p.icon className="h-4 w-4 text-muted-foreground" />
                  <span>{p.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}

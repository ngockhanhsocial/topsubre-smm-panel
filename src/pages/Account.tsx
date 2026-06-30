import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import TwoFactorSetup from "@/components/TwoFactorSetup";
import SessionManager from "@/components/SessionManager";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import {
  User, Key, Copy, Eye, EyeOff, RefreshCw, Mail, Phone, Save,
  ChevronRight, KeyRound, Send, ImageIcon, Link2, Shield, ExternalLink
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const formatVND = (n: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

type SectionKey = "account_info" | "change_password" | "telegram_config" | "email_config" | "api_key" | "two_factor" | "sessions";

const sectionMeta: { key: SectionKey; label: string; icon: React.ReactNode }[] = [
  { key: "account_info", label: "Thông tin tài khoản", icon: <User className="h-4 w-4" /> },
  { key: "change_password", label: "Đổi mật khẩu", icon: <KeyRound className="h-4 w-4" /> },
  { key: "two_factor", label: "Xác thực 2 lớp (2FA)", icon: <Shield className="h-4 w-4" /> },
  { key: "sessions", label: "Phiên đăng nhập", icon: <Key className="h-4 w-4" /> },
  { key: "telegram_config", label: "Chức năng Telegram", icon: <Send className="h-4 w-4" /> },
  { key: "email_config", label: "Cấu hình Email", icon: <Mail className="h-4 w-4" /> },
  { key: "api_key", label: "API Key", icon: <Key className="h-4 w-4" /> },
];

export default function Account() {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const isWelcome = searchParams.get("welcome") === "1";
  const [activeSection, setActiveSection] = useState<SectionKey>(isWelcome ? "account_info" : "account_info");
  const [welcomeDismissed, setWelcomeDismissed] = useState(false);
  const showWelcome = isWelcome && !welcomeDismissed;

  // Profile fields
  const [fullName, setFullName] = useState(profile?.full_name || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [avatarUrl, setAvatarUrl] = useState((profile as any)?.avatar_url || "");
  const [facebookUrl, setFacebookUrl] = useState((profile as any)?.facebook_url || "");
  const [saving, setSaving] = useState(false);

  // Telegram
  const [telegramNotif, setTelegramNotif] = useState(false);
  const [telegramOtp, setTelegramOtp] = useState(false);
  const [balanceAlert, setBalanceAlert] = useState("0");
  const [tgNotifyDeposit, setTgNotifyDeposit] = useState(true);
  const [tgNotifyOrder, setTgNotifyOrder] = useState(false);
  const [tgNotifyRefund, setTgNotifyRefund] = useState(true);
  const [tgNotifyNews, setTgNotifyNews] = useState(true);
  const [savingTelegram, setSavingTelegram] = useState(false);

  // Email notifications
  const [emailNotif, setEmailNotif] = useState(false);
  const [emailNotifyDeposit, setEmailNotifyDeposit] = useState(true);
  const [emailNotifyOrder, setEmailNotifyOrder] = useState(false);
  const [emailNotifyRefund, setEmailNotifyRefund] = useState(true);
  const [savingEmail, setSavingEmail] = useState(false);

  // Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  // API key
  const [showApiKey, setShowApiKey] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [localApiKey, setLocalApiKey] = useState<string | null>(null);
  const currentApiKey = localApiKey ?? profile?.api_key ?? "";

  // Fetch admin toggle settings
  const { data: sectionSettings } = useQuery({
    queryKey: ["account-section-settings"],
    queryFn: async () => {
      const keys = sectionMeta.map(s => `account_section_${s.key}`);
      const { data } = await supabase.from("site_settings").select("*").in("key", keys);
      const map: Record<string, boolean> = {};
      sectionMeta.forEach(s => { map[s.key] = true; }); // default all on
      (data || []).forEach((d: any) => {
        const sKey = d.key.replace("account_section_", "") as SectionKey;
        map[sKey] = d.value !== "false";
      });
      return map;
    },
  });

  // Fetch user rank from DB
  const { data: userRank } = useQuery({
    queryKey: ["user-rank", user?.id],
    queryFn: async () => {
      const { data } = await supabase.rpc("get_user_rank", { p_user_id: user!.id });
      return data?.[0] || { rank_name: "Thành viên", rank_icon: "👤", rank_color: "#6b7280", rank_discount: 0 };
    },
    enabled: !!user?.id,
  });

  // Fetch bot info for link
  const { data: botInfo } = useQuery({
    queryKey: ["telegram-bot-info"],
    queryFn: async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/telegram-bot`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` },
          body: JSON.stringify({ action: "get_bot_info" }),
        }
      );
      return res.json();
    },
    staleTime: 600000,
  });

  useEffect(() => {
    if (profile) {
      const p = profile as any;
      setFullName(profile.full_name || "");
      setPhone(profile.phone || "");
      setAvatarUrl(p.avatar_url || "");
      setFacebookUrl(p.facebook_url || "");
      setTelegramNotif(p.telegram_notifications || false);
      setTelegramOtp(p.telegram_otp || false);
      setBalanceAlert(String(p.telegram_balance_alert || 0));
      setTgNotifyDeposit(p.telegram_notify_deposit ?? true);
      setTgNotifyOrder(p.telegram_notify_order ?? false);
      setTgNotifyRefund(p.telegram_notify_refund ?? true);
      setTgNotifyNews(p.telegram_notify_news ?? true);
      setEmailNotif(p.email_notifications ?? false);
      setEmailNotifyDeposit(p.email_notify_deposit ?? true);
      setEmailNotifyOrder(p.email_notify_order ?? false);
      setEmailNotifyRefund(p.email_notify_refund ?? true);
    }
  }, [profile]);

  const visibleSections = sectionMeta.filter(s => sectionSettings?.[s.key] !== false);

  const handleSaveProfile = async () => {
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: fullName, phone, avatar_url: avatarUrl, facebook_url: facebookUrl } as any)
      .eq("user_id", user!.id);
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    else toast({ title: "Cập nhật thành công!" });
    setSaving(false);
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 8) {
      toast({ title: "Mật khẩu mới phải ít nhất 8 ký tự", variant: "destructive" });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({ title: "Mật khẩu mới không khớp", variant: "destructive" });
      return;
    }
    setChangingPw(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    else {
      toast({ title: "Đổi mật khẩu thành công!" });
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
    }
    setChangingPw(false);
  };

  const copyApiKey = () => {
    navigator.clipboard.writeText(currentApiKey);
    toast({ title: "Đã copy API key!" });
  };

  const regenerateApiKey = async () => {
    setRegenerating(true);
    const newKey = "smm_" + crypto.randomUUID().replace(/-/g, "");
    const { error } = await supabase.from("profiles").update({ api_key: newKey }).eq("user_id", user!.id);
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    else {
      setLocalApiKey(newKey);
      setShowApiKey(true);
      toast({ title: "API Key đã được tạo mới!" });
    }
    setRegenerating(false);
  };

  const telegramLinked = !!(profile as any)?.telegram_chat_id;
  const botUsername = botInfo?.result?.username;

  const handleSaveTelegram = async () => {
    setSavingTelegram(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        telegram_notifications: telegramNotif,
        telegram_otp: telegramOtp,
        telegram_balance_alert: parseFloat(balanceAlert) || 0,
        telegram_notify_deposit: tgNotifyDeposit,
        telegram_notify_order: tgNotifyOrder,
        telegram_notify_refund: tgNotifyRefund,
        telegram_notify_news: tgNotifyNews,
      } as any)
      .eq("user_id", user!.id);
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    else toast({ title: "Đã lưu cấu hình Telegram!" });
    setSavingTelegram(false);
  };

  const handleSaveEmail = async () => {
    if (emailNotif && !user?.email) {
      toast({ title: "Tài khoản chưa có email", description: "Vui lòng cập nhật email trước khi bật thông báo.", variant: "destructive" });
      return;
    }
    setSavingEmail(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        email_notifications: emailNotif,
        email_notify_deposit: emailNotifyDeposit,
        email_notify_order: emailNotifyOrder,
        email_notify_refund: emailNotifyRefund,
      } as any)
      .eq("user_id", user!.id);
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    else toast({ title: "Đã lưu cấu hình Email!" });
    setSavingEmail(false);
  };

  const disconnectTelegram = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    await fetch(
      `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/telegram-bot`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${session?.access_token}` },
        body: JSON.stringify({ action: "disconnect" }),
      }
    );
    toast({ title: "Đã ngắt kết nối Telegram" });
  };

  return (
    <DashboardLayout>
      <div className="space-y-4 max-w-2xl mx-auto">
        <h1 className="text-xl font-bold px-1">Tài Khoản</h1>

        {/* Welcome banner after registration */}
        {showWelcome && (
          <Card className="border-primary/40 bg-primary/5 overflow-hidden">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <div className="text-2xl shrink-0">🎉</div>
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-sm sm:text-base text-primary mb-1">
                    Chào mừng bạn đến với hệ thống!
                  </h3>
                  <p className="text-xs sm:text-sm text-foreground/80 leading-relaxed mb-3">
                    Vui lòng kiểm tra & hoàn tất thông tin: <b>họ tên</b>, <b>số điện thoại/Zalo</b>,{" "}
                    <b>ảnh đại diện</b> và <b>liên kết Telegram</b> để nhận thông báo đơn hàng và bảo mật tài khoản.
                    Bạn không cần xác minh email — có thể bắt đầu sử dụng ngay.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => {
                        setActiveSection("account_info");
                        document.querySelector('input')?.focus();
                      }}
                    >
                      Cập nhật thông tin
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setWelcomeDismissed(true);
                        const next = new URLSearchParams(searchParams);
                        next.delete("welcome");
                        setSearchParams(next, { replace: true });
                      }}
                    >
                      Đã hiểu, ẩn thông báo
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Profile Card */}
        <Card className="overflow-hidden border-0 shadow-lg">
          <div className="bg-gradient-to-br from-blue-400/80 via-blue-500/70 to-blue-600/80 p-5 sm:p-6">
            <div className="flex items-center gap-4 mb-4">
              <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-xl bg-background/90 flex items-center justify-center overflow-hidden shadow-lg">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Avatar" className="h-full w-full object-cover" />
                ) : (
                  <User className="h-8 w-8 text-muted-foreground" />
                )}
              </div>
              <div>
                <p className="text-lg sm:text-xl font-bold text-white">{profile?.username || "—"}</p>
                <div className="mt-1 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/30 bg-white/10 text-white text-sm">
                  💳 {formatVND(profile?.balance || 0)}
                </div>
              </div>
            </div>
            <div className="space-y-2 text-white/90 text-sm">
              <div className="flex justify-between items-center py-2 border-b border-white/20">
                <span className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" /> Điện Thoại:</span>
                <span className="font-medium">{profile?.phone || "—"}</span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-white/20">
                <span className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" /> Email:</span>
                <span className="font-medium text-xs sm:text-sm truncate max-w-[200px]">{user?.email || "—"}</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="flex items-center gap-2"><Shield className="h-3.5 w-3.5" /> Cấp bậc:</span>
                <span className="font-semibold">{userRank?.rank_icon} {userRank?.rank_name || "Thành viên"}</span>
              </div>
            </div>
          </div>
        </Card>

        {/* Section Navigation */}
        <Card>
          <CardContent className="p-2">
            {visibleSections.map((section, i) => (
              <button
                key={section.key}
                onClick={() => setActiveSection(section.key)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-lg transition-all text-sm ${
                  activeSection === section.key
                    ? "bg-primary/10 text-primary font-semibold"
                    : "hover:bg-muted text-foreground"
                }`}
              >
                <span className="flex items-center gap-3">
                  {section.icon}
                  {section.label}
                </span>
                <div className="flex items-center gap-2">
                  {activeSection === section.key && (
                    <div className="h-2.5 w-2.5 rounded-full bg-primary" />
                  )}
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </div>
              </button>
            ))}
          </CardContent>
        </Card>

        {/* ===== SECTION: Account Info ===== */}
        {activeSection === "account_info" && sectionSettings?.account_info !== false && (
          <Card>
            <CardContent className="p-5 space-y-5">
              <div className="flex items-center gap-2 border-b pb-3">
                <div className="w-1 h-5 bg-primary rounded-full" />
                <h2 className="font-semibold">Cập nhật thông tin tài khoản</h2>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Họ và tên</Label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Nhập họ tên" />
                </div>

                <div className="space-y-2">
                  <Label>Tài Khoản</Label>
                  <Input value={profile?.username || ""} disabled className="bg-muted" />
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5" /> Link ảnh đại diện
                  </Label>
                  <Input value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://..." />
                  <p className="text-xs text-muted-foreground italic">
                    Website hỗ trợ get link ảnh:{" "}
                    <a href="https://linkanh.xyz/" target="_blank" rel="noopener noreferrer" className="text-primary underline font-medium">
                      Tại Đây
                    </a>
                  </p>
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" /> Email{" "}
                    {profile?.email_verified && <span className="text-xs text-orange-500 font-medium">(Đã xác thực)</span>}
                  </Label>
                  <Input value={user?.email || ""} disabled className="bg-muted" />
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> Số Điện Thoại</Label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0xxx xxx xxx" />
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-1.5"><Link2 className="h-3.5 w-3.5" /> Link Facebook</Label>
                  <Input value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} placeholder="Link Facebook" />
                </div>

                <Button onClick={handleSaveProfile} disabled={saving} className="w-full sm:w-auto gap-2">
                  <Save className="h-4 w-4" />
                  {saving ? "Đang lưu..." : "Lưu Thông Tin"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ===== SECTION: Change Password ===== */}
        {activeSection === "change_password" && sectionSettings?.change_password !== false && (
          <Card>
            <CardContent className="p-5 space-y-5">
              <div className="flex items-center gap-2 border-b pb-3">
                <div className="w-1 h-5 bg-primary rounded-full" />
                <h2 className="font-semibold">Thay đổi mật khẩu</h2>
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Mật khẩu hiện tại <span className="text-destructive">*</span></Label>
                  <div className="relative">
                    <Input
                      type={showCurrentPw ? "text" : "password"}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Nhập mật khẩu hiện tại"
                    />
                    <button onClick={() => setShowCurrentPw(!showCurrentPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      {showCurrentPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Mật khẩu mới <span className="text-destructive">*</span></Label>
                  <div className="relative">
                    <Input
                      type={showNewPw ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nhập mật khẩu mới"
                    />
                    <button onClick={() => setShowNewPw(!showNewPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      {showNewPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Nhập lại mật khẩu mới <span className="text-destructive">*</span></Label>
                  <div className="relative">
                    <Input
                      type={showConfirmPw ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới"
                    />
                    <button onClick={() => setShowConfirmPw(!showConfirmPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                      {showConfirmPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-muted text-sm space-y-1">
                  <p className="font-semibold">Yêu cầu mật khẩu:</p>
                  <p className="text-muted-foreground text-xs italic">Vui lòng làm theo hướng dẫn này để tạo mật khẩu mạnh:</p>
                  <ul className="list-disc ml-5 text-xs text-muted-foreground space-y-0.5">
                    <li>Dài tối thiểu 8 ký tự.</li>
                    <li>Bao gồm chữ cái, chữ số và kí tự đặc biệt</li>
                    <li>Không sử dụng mật khẩu đã dùng trước đó</li>
                  </ul>
                </div>

                <Button onClick={handleChangePassword} disabled={changingPw} className="w-full sm:w-auto gap-2">
                  <KeyRound className="h-4 w-4" />
                  {changingPw ? "Đang xử lý..." : "Xác nhận"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ===== SECTION: Telegram Config ===== */}
        {activeSection === "telegram_config" && sectionSettings?.telegram_config !== false && (
           <Card>
            <CardContent className="p-5 space-y-5">
              <div className="flex items-center gap-2 border-b pb-3">
                <div className="w-1 h-5 bg-primary rounded-full" />
                <h2 className="font-semibold">Cấu hình Telegram</h2>
              </div>

              <div className="space-y-4">
                {/* Connection status */}
                {telegramLinked ? (
                  <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20 text-sm">
                    <p className="font-medium text-green-600">✅ Telegram đã được liên kết</p>
                    <Button variant="outline" size="sm" className="mt-2 gap-2 text-destructive" onClick={disconnectTelegram}>
                      Ngắt kết nối
                    </Button>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-muted text-sm space-y-2">
                    <p className="font-medium">⚠️ Chưa liên kết Telegram</p>
                    <p className="text-xs text-muted-foreground">Nhấn nút bên dưới để liên kết tài khoản Telegram</p>
                    {botUsername && (
                      <a
                        href={`https://t.me/${botUsername}?start=${user?.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <Button size="sm" className="gap-2 mt-1">
                          <Send className="h-4 w-4" /> Liên kết Telegram
                          <ExternalLink className="h-3 w-3" />
                        </Button>
                      </a>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Bật nhận thông báo từ Telegram</span>
                  <Switch checked={telegramNotif} onCheckedChange={setTelegramNotif} disabled={!telegramLinked} />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Bảo Mật 2 Lớp (Mã OTP gửi về Telegram)</span>
                  <Switch checked={telegramOtp} onCheckedChange={setTelegramOtp} disabled={!telegramLinked} />
                </div>

                {/* Granular telegram preferences */}
                <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Loại thông báo Telegram</p>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">💰 Nạp tiền thành công</span>
                    <Switch checked={tgNotifyDeposit} onCheckedChange={setTgNotifyDeposit} disabled={!telegramLinked || !telegramNotif} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">📦 Đơn hàng hoàn thành</span>
                    <Switch checked={tgNotifyOrder} onCheckedChange={setTgNotifyOrder} disabled={!telegramLinked || !telegramNotif} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">↩️ Hoàn tiền / huỷ đơn</span>
                    <Switch checked={tgNotifyRefund} onCheckedChange={setTgNotifyRefund} disabled={!telegramLinked || !telegramNotif} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">📰 Tin tức &amp; khuyến mãi</span>
                    <Switch checked={tgNotifyNews} onCheckedChange={setTgNotifyNews} disabled={!telegramLinked || !telegramNotif} />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="font-semibold">Cảnh báo số dư chuẩn bị hết</Label>
                  <Input
                    type="number"
                    value={balanceAlert}
                    onChange={(e) => setBalanceAlert(e.target.value)}
                    placeholder="20000"
                    disabled={!telegramLinked}
                  />
                  <p className="text-xs text-muted-foreground italic">
                    - Hệ thống sẽ quét 2 giờ 1 lần và gửi tin nhắn cảnh báo về telegram khi số dư nhỏ hơn mốc đã điền.
                  </p>
                  <p className="text-xs text-muted-foreground italic">
                    - Hệ thống sẽ không cảnh báo nếu bạn điền 0
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-muted text-sm space-y-1">
                  <p className="font-semibold">Chức năng Telegram:</p>
                  <ol className="list-decimal ml-5 text-xs text-muted-foreground space-y-1">
                    <li>Cảnh báo đăng nhập, đổi mật khẩu v.v để bảo mật nick an toàn</li>
                    <li>Nhận mã OTP khi đăng nhập vào hệ thống</li>
                    <li>Thông báo tin tức cập nhật mới quan trọng của website</li>
                    <li>Thông báo nạp tiền thành công, hết tiền để nạp tiền cho khách hàng sử dụng</li>
                    <li>Thông báo dịch vụ bị hoàn tiền và uid hết hạn.</li>
                  </ol>
                </div>

                <Button onClick={handleSaveTelegram} disabled={savingTelegram || !telegramLinked} className="w-full sm:w-auto gap-2">
                  <Save className="h-4 w-4" /> {savingTelegram ? "Đang lưu..." : "Lưu Thông Tin"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ===== SECTION: Email Config ===== */}
        {activeSection === "email_config" && sectionSettings?.email_config !== false && (
          <Card>
            <CardContent className="p-5 space-y-5">
              <div className="flex items-center gap-2 border-b pb-3">
                <div className="w-1 h-5 bg-primary rounded-full" />
                <h2 className="font-semibold">Cấu hình Email</h2>
              </div>

              <div className="space-y-4">
                {/* Current email status */}
                <div className={cn(
                  "p-3 rounded-lg border text-sm",
                  user?.email
                    ? "bg-green-500/10 border-green-500/20"
                    : "bg-amber-500/10 border-amber-500/20"
                )}>
                  {user?.email ? (
                    <>
                      <p className="font-medium text-green-700 dark:text-green-400 flex items-center gap-2">
                        <Mail className="h-4 w-4" /> Email nhận thông báo
                      </p>
                      <p className="text-xs text-muted-foreground mt-1 break-all">{user.email}</p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium text-amber-700 dark:text-amber-400">⚠️ Tài khoản chưa có email</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Vui lòng cập nhật email ở phần Thông tin tài khoản trước khi bật thông báo qua email.
                      </p>
                    </>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Bật nhận thông báo qua Email</span>
                  <Switch checked={emailNotif} onCheckedChange={setEmailNotif} disabled={!user?.email} />
                </div>

                <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Loại thông báo Email</p>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">💰 Nạp tiền thành công</span>
                    <Switch checked={emailNotifyDeposit} onCheckedChange={setEmailNotifyDeposit} disabled={!emailNotif} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">📦 Đơn hàng hoàn thành</span>
                    <Switch checked={emailNotifyOrder} onCheckedChange={setEmailNotifyOrder} disabled={!emailNotif} />
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm">↩️ Hoàn tiền / dịch vụ bị huỷ</span>
                    <Switch checked={emailNotifyRefund} onCheckedChange={setEmailNotifyRefund} disabled={!emailNotif} />
                  </div>
                </div>

                <p className="text-xs text-muted-foreground italic">
                  💡 Mỗi thông báo email sẽ gửi tới địa chỉ <b>{user?.email || "—"}</b>. Bật/tắt từng loại để giảm spam.
                </p>

                <Button onClick={handleSaveEmail} disabled={savingEmail} className="w-full sm:w-auto gap-2">
                  <Save className="h-4 w-4" /> {savingEmail ? "Đang lưu..." : "Lưu Thông Tin"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* ===== SECTION: 2FA ===== */}
        {activeSection === "two_factor" && (
          <Card>
            <CardContent className="p-5 space-y-5">
              <div className="flex items-center gap-2 border-b pb-3">
                <div className="w-1 h-5 bg-primary rounded-full" />
                <h2 className="font-semibold flex items-center gap-2"><Shield className="h-4 w-4" /> Xác thực 2 lớp (2FA)</h2>
              </div>
              <TwoFactorSetup />
            </CardContent>
          </Card>
        )}

        {/* ===== SECTION: Sessions ===== */}
        {activeSection === "sessions" && (
          <Card>
            <CardContent className="p-5 space-y-5">
              <div className="flex items-center gap-2 border-b pb-3">
                <div className="w-1 h-5 bg-primary rounded-full" />
                <h2 className="font-semibold flex items-center gap-2"><Key className="h-4 w-4" /> Quản lý phiên đăng nhập</h2>
              </div>
              <SessionManager />
            </CardContent>
          </Card>
        )}


        {activeSection === "api_key" && sectionSettings?.api_key !== false && (
          <Card>
            <CardContent className="p-5 space-y-5">
              <div className="flex items-center gap-2 border-b pb-3">
                <div className="w-1 h-5 bg-primary rounded-full" />
                <h2 className="font-semibold flex items-center gap-2"><Key className="h-4 w-4" /> API Key</h2>
              </div>

              <p className="text-sm text-muted-foreground">Sử dụng API key này để tích hợp với hệ thống qua API v2</p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <Input
                  value={showApiKey ? currentApiKey : "••••••••••••••••••••••••••••"}
                  readOnly
                  className="font-mono text-xs flex-1"
                />
                <div className="flex gap-2">
                  <Button variant="outline" size="icon" onClick={() => setShowApiKey(!showApiKey)} className="shrink-0">
                    {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                  <Button variant="outline" size="icon" onClick={copyApiKey} className="shrink-0">
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="destructive" size="sm" disabled={regenerating} className="gap-2">
                    <RefreshCw className="h-4 w-4" />
                    {regenerating ? "Đang tạo..." : "Tạo API Key mới"}
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Tạo API Key mới?</AlertDialogTitle>
                    <AlertDialogDescription>
                      API key cũ sẽ bị vô hiệu hóa ngay lập tức. Tất cả các kết nối API đang sử dụng key cũ sẽ ngừng hoạt động.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Hủy</AlertDialogCancel>
                    <AlertDialogAction onClick={regenerateApiKey}>Xác nhận tạo mới</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}

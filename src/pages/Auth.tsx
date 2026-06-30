import { getClientIp } from "@/lib/getClientIp";
import { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useToast } from "@/hooks/use-toast";
import { Eye, EyeOff, Zap, Shield, TrendingUp, Users, ArrowRight, Mail, Lock, User, KeyRound, Phone } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import SweetAlert from "@/components/SweetAlert";

const getPasswordStrength = (password: string): { score: number; label: string; color: string } => {
  let score = 0;
  if (password.length >= 6) score++;
  if (password.length >= 10) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;
  if (score <= 1) return { score: 20, label: "Yếu", color: "bg-red-500" };
  if (score <= 2) return { score: 40, label: "Trung bình", color: "bg-orange-500" };
  if (score <= 3) return { score: 60, label: "Khá", color: "bg-yellow-500" };
  if (score <= 4) return { score: 80, label: "Mạnh", color: "bg-emerald-500" };
  return { score: 100, label: "Rất mạnh", color: "bg-green-500" };
};

// Generate auto email from username
const generateAutoEmail = (username: string) => `${username}@smmpanel.auto`;

export default function Auth() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");

  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [regEmail, setRegEmail] = useState("");
  const [regUsername, setRegUsername] = useState("");
  const [regFullName, setRegFullName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regConfirmPassword, setRegConfirmPassword] = useState("");
  const [noEmail, setNoEmail] = useState(false);

  // 2FA state
  const [twoFARequired, setTwoFARequired] = useState(false);
  const [twoFACode, setTwoFACode] = useState("");
  const [twoFASession, setTwoFASession] = useState<any>(null);

  // SweetAlert state
  const [alert, setAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({
    open: false, type: "success", title: "", description: ""
  });

  const passwordStrength = useMemo(() => getPasswordStrength(regPassword), [regPassword]);

  // Fetch appearance settings
  const { data: siteSettings } = useQuery({
    queryKey: ["auth-site-settings"],
    queryFn: async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("key, value")
        .in("key", ["auth_bg_url", "logo_url", "site_name"]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 300000,
  });

  const showSweetAlert = (type: "success" | "error" | "info" | "warning", title: string, description: string) => {
    setAlert({ open: true, type, title, description });
  };

  const checkBlockedIp = async (): Promise<boolean> => {
    try {
      const ip = await getClientIp();
      if (!ip) return false;
      const { data } = await supabase.from("blocked_ips" as any).select("id").eq("ip_address", ip).limit(1);
      if (data && data.length > 0) {
        showSweetAlert("error", "Truy cập bị từ chối", "Địa chỉ IP của bạn đã bị chặn. Liên hệ quản trị viên.");
        return true;
      }
      return false;
    } catch { return false; }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (await checkBlockedIp()) { setLoading(false); return; }

    let email = loginIdentifier;
    if (!loginIdentifier.includes("@")) {
      const { data } = await supabase.from("profiles").select("user_id").eq("username", loginIdentifier).single();
      if (!data) {
        showSweetAlert("error", "Đăng nhập thất bại", "Tên đăng nhập không tồn tại");
        setLoading(false);
        return;
      }
      email = loginIdentifier;
    }
    const { data: authData, error } = await supabase.auth.signInWithPassword({ email, password: loginPassword });
    if (error) {
      showSweetAlert("error", "Đăng nhập thất bại", error.message);
      setLoading(false);
      return;
    }

    // Check if 2FA is enabled
    try {
      const { data: twofa } = await supabase.from("user_2fa").select("is_enabled").eq("user_id", authData.user.id).maybeSingle();
      if (twofa?.is_enabled) {
        setTwoFARequired(true);
        setTwoFASession(authData);
        setLoading(false);
        return;
      }
    } catch {
      // 2FA check failed, proceed normally
    }

    showSweetAlert("success", "Đăng nhập thành công!", "Đang chuyển hướng đến Dashboard...");
    setTimeout(() => navigate("/dashboard"), 1500);
    setLoading(false);
  };

  const handleVerify2FA = async () => {
    if (twoFACode.length < 6) {
      showSweetAlert("warning", "Nhập mã OTP", "Vui lòng nhập mã 6 chữ số từ ứng dụng Authenticator");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("two-factor-auth", {
        body: { action: "validate", token: twoFACode },
      });
      if (error || !data?.success) {
        showSweetAlert("error", "Mã OTP sai", data?.error || "Vui lòng thử lại");
        setLoading(false);
        return;
      }
      showSweetAlert("success", "Đăng nhập thành công!", "Đang chuyển hướng đến Dashboard...");
      setTimeout(() => navigate("/dashboard"), 1500);
    } catch (err: any) {
      showSweetAlert("error", "Lỗi xác thực", err.message || "Không thể xác thực 2FA");
    }
    setLoading(false);
  };


  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (regPassword !== regConfirmPassword) {
      showSweetAlert("warning", "Lỗi xác nhận", "Mật khẩu xác nhận không khớp");
      return;
    }
    if (regPassword.length < 6) {
      showSweetAlert("warning", "Mật khẩu yếu", "Mật khẩu phải có ít nhất 6 ký tự");
      return;
    }
    if (regUsername.length < 3) {
      showSweetAlert("warning", "Tên đăng nhập ngắn", "Tên đăng nhập phải có ít nhất 3 ký tự");
      return;
    }
    setLoading(true);

    if (await checkBlockedIp()) { setLoading(false); return; }

    const emailToUse = noEmail ? generateAutoEmail(regUsername) : regEmail;

    const { error } = await supabase.auth.signUp({
      email: emailToUse,
      password: regPassword,
      options: {
        emailRedirectTo: window.location.origin,
        data: { username: regUsername, full_name: regFullName, phone: regPhone },
      },
    });
    if (error) {
      showSweetAlert("error", "Đăng ký thất bại", error.message);
    } else {
      // Send welcome notification if configured
      try {
        const { data: welcomeData } = await supabase.from("site_settings").select("value").eq("key", "welcome_message").single();
        if (welcomeData?.value) {
          const { data: { user: newUser } } = await supabase.auth.getUser();
          if (newUser) {
            await supabase.from("notifications").insert({
              user_id: newUser.id,
              title: "Chào mừng bạn! 🎉",
              message: welcomeData.value,
              type: "info",
            });
          }
        }
      } catch {} // silently ignore if welcome message not configured
      showSweetAlert("success", "Đăng ký thành công!", "Vui lòng cập nhật thông tin tài khoản của bạn.");
      setTimeout(() => navigate("/account?welcome=1", { replace: true }), 1200);
    }
    setLoading(false);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(forgotEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      showSweetAlert("error", "Gửi email thất bại", error.message);
    } else {
      showSweetAlert("success", "Đã gửi email!", "Kiểm tra hộp thư để đặt lại mật khẩu.");
      setForgotMode(false);
    }
    setLoading(false);
  };

  const brandingStats = [
    { icon: Users, value: "10,000+", label: "Người dùng" },
    { icon: TrendingUp, value: "1M+", label: "Đơn hoàn thành" },
    { icon: Shield, value: "99.9%", label: "Uptime" },
  ];

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-background">
      {/* SweetAlert */}
      <SweetAlert
        open={alert.open}
        type={alert.type}
        title={alert.title}
        description={alert.description}
        onClose={() => setAlert(a => ({ ...a, open: false }))}
      />

      {/* Branding Panel */}
      <div className="relative lg:w-1/2 bg-gradient-to-br from-primary via-primary/90 to-primary/70 text-primary-foreground overflow-hidden">
        {/* Custom auth background */}
        {siteSettings?.auth_bg_url && (
          <div className="absolute inset-0 z-0">
            <img src={siteSettings.auth_bg_url} alt="" className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-primary/60" />
          </div>
        )}
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute -top-20 -left-20 w-72 h-72 bg-white/10 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-10 right-10 w-96 h-96 bg-white/5 rounded-full blur-3xl animate-float" style={{ animationDelay: "2s" }} />
          <div className="absolute top-1/2 left-1/3 w-48 h-48 bg-white/10 rounded-full blur-2xl animate-float" style={{ animationDelay: "4s" }} />
        </div>

        <div className="relative z-10 flex flex-col justify-center h-full p-8 lg:p-16">
          <div className="flex items-center gap-3 mb-8 lg:mb-12">
            {siteSettings?.logo_url ? (
              <img src={siteSettings.logo_url} alt="Logo" className="h-12 w-auto rounded-2xl" />
            ) : (
              <div className="w-12 h-12 bg-white/20 backdrop-blur-sm rounded-2xl flex items-center justify-center">
                <Zap className="h-7 w-7" />
              </div>
            )}
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{siteSettings?.site_name || "SMM Panel VN"}</h1>
              <p className="text-sm opacity-80">Social Media Marketing</p>
            </div>
          </div>

          <div className="mb-8 lg:mb-12 animate-fade-up">
            <h2 className="text-3xl lg:text-4xl xl:text-5xl font-bold leading-tight mb-4">
              Tăng tương tác<br />
              <span className="text-white/80">Mạng xã hội</span><br />
              Nhanh & Hiệu quả
            </h2>
            <p className="text-lg opacity-80 max-w-md">
              Nền tảng dịch vụ SMM hàng đầu Việt Nam. Tự động hóa hoàn toàn, giá cả cạnh tranh.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 lg:gap-6">
            {brandingStats.map((stat, i) => (
              <div key={i} className="bg-white/10 backdrop-blur-sm rounded-2xl p-4 text-center animate-fade-up" style={{ animationDelay: `${i * 150}ms` }}>
                <stat.icon className="h-6 w-6 mx-auto mb-2 opacity-80" />
                <p className="text-xl lg:text-2xl font-bold">{stat.value}</p>
                <p className="text-xs opacity-70">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-12 relative">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>

        <div className="w-full max-w-md animate-fade-up">
          {forgotMode ? (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold">Quên mật khẩu</h2>
                <p className="text-muted-foreground mt-1">Nhập email để nhận link đặt lại mật khẩu</p>
              </div>
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="forgot-email">Email</Label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input id="forgot-email" type="email" value={forgotEmail} onChange={(e) => setForgotEmail(e.target.value)} placeholder="email@example.com" required className="pl-10" />
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Đang gửi..." : "Gửi link đặt lại"}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
                <Button type="button" variant="ghost" className="w-full" onClick={() => setForgotMode(false)}>
                  ← Quay lại đăng nhập
                </Button>
              </form>
            </div>
          ) : (
            <>
              <div className="mb-8">
                <h2 className="text-2xl font-bold">{twoFARequired ? "Xác thực 2 lớp" : "Chào mừng bạn!"}</h2>
                <p className="text-muted-foreground mt-1">{twoFARequired ? "Nhập mã OTP từ ứng dụng Authenticator" : "Đăng nhập hoặc tạo tài khoản mới"}</p>
              </div>

              {twoFARequired ? (
                <div className="space-y-4">
                  <div className="flex justify-center mb-4">
                    <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                      <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Mã OTP (6 chữ số)</Label>
                    <Input
                      value={twoFACode}
                      onChange={(e) => setTwoFACode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      placeholder="000000"
                      className="text-center text-2xl tracking-[0.5em] font-mono h-14"
                      maxLength={6}
                      autoFocus
                      onKeyDown={(e) => e.key === "Enter" && handleVerify2FA()}
                    />
                    <p className="text-xs text-muted-foreground text-center">Hoặc nhập mã dự phòng (backup code)</p>
                  </div>
                  <Button onClick={handleVerify2FA} disabled={loading || twoFACode.length < 6} className="w-full h-11 font-bold">
                    {loading ? "Đang xác thực..." : "Xác nhận"}
                  </Button>
                  <Button variant="ghost" className="w-full" onClick={() => { setTwoFARequired(false); setTwoFACode(""); supabase.auth.signOut(); }}>
                    ← Quay lại đăng nhập
                  </Button>
                </div>
              ) : (
              <Tabs defaultValue="login" className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-6">
                  <TabsTrigger value="login">Đăng nhập</TabsTrigger>
                  <TabsTrigger value="register">Đăng ký</TabsTrigger>
                </TabsList>

                <TabsContent value="login">
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-id">Email hoặc tên đăng nhập</Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input id="login-id" value={loginIdentifier} onChange={(e) => setLoginIdentifier(e.target.value)} placeholder="email@example.com" required maxLength={255} className="pl-10" />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="login-pass">Mật khẩu</Label>
                        <button type="button" className="text-xs text-primary hover:underline" onClick={() => setForgotMode(true)}>
                          Quên mật khẩu?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input id="login-pass" type={showPassword ? "text" : "password"} value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="••••••••" required maxLength={128} className="pl-10 pr-10" />
                        <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-0 h-full" onClick={() => setShowPassword(!showPassword)}>
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                    </div>
                    <Button type="submit" className="w-full h-11 text-base" disabled={loading}>
                      {loading ? "Đang xử lý..." : "Đăng nhập"}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="register">
                  <form onSubmit={handleRegister} className="space-y-3">
                    {/* Username */}
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-username">Tên đăng nhập</Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input id="reg-username" value={regUsername} onChange={(e) => setRegUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))} placeholder="Tên đăng nhập" required minLength={3} maxLength={30} className="pl-10" />
                      </div>
                    </div>

                    {/* Email with "no email" toggle */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <Label htmlFor="reg-email">Email</Label>
                        <button
                          type="button"
                          onClick={() => { setNoEmail(!noEmail); if (!noEmail) setRegEmail(""); }}
                          className="text-[11px] px-2 py-0.5 rounded-full border border-primary/40 text-primary hover:bg-primary/10 transition-colors font-medium"
                        >
                          {noEmail ? "✓ Dùng email tự động" : "Tôi chưa có email"}
                        </button>
                      </div>
                      {!noEmail ? (
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input id="reg-email" type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} placeholder="Email dùng để khôi phục mật khẩu" required maxLength={255} className="pl-10" />
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20 text-xs text-muted-foreground">
                          <Mail className="h-3.5 w-3.5 text-primary shrink-0" />
                          <span>Hệ thống sẽ tạo email tự động: <strong className="text-foreground">{regUsername ? generateAutoEmail(regUsername) : "username@smmpanel.auto"}</strong></span>
                        </div>
                      )}
                    </div>

                    {/* Full name */}
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-fullname">Họ và tên</Label>
                      <div className="relative">
                        <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input id="reg-fullname" value={regFullName} onChange={(e) => setRegFullName(e.target.value)} placeholder="Họ và Tên của bạn" maxLength={100} className="pl-10" />
                      </div>
                    </div>

                    {/* Phone */}
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-phone">SĐT/Zalo</Label>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input id="reg-phone" value={regPhone} onChange={(e) => setRegPhone(e.target.value)} placeholder="SĐT/Zalo" maxLength={15} className="pl-10" />
                      </div>
                    </div>

                    {/* Password */}
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-pass">Mật khẩu</Label>
                      <div className="relative">
                        <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input id="reg-pass" type={showRegPassword ? "text" : "password"} value={regPassword} onChange={(e) => setRegPassword(e.target.value)} placeholder="Ít nhất 6 ký tự" required minLength={6} maxLength={128} className="pl-10 pr-10" />
                        <Button type="button" variant="ghost" size="icon" className="absolute right-1 top-0 h-full" onClick={() => setShowRegPassword(!showRegPassword)}>
                          {showRegPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </Button>
                      </div>
                      {regPassword && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">Độ mạnh:</span>
                            <span className={`font-medium ${passwordStrength.score >= 60 ? "text-emerald-500" : passwordStrength.score >= 40 ? "text-orange-500" : "text-red-500"}`}>
                              {passwordStrength.label}
                            </span>
                          </div>
                          <Progress value={passwordStrength.score} className="h-1.5" />
                        </div>
                      )}
                    </div>

                    {/* Confirm password */}
                    <div className="space-y-1.5">
                      <Label htmlFor="reg-confirm">Xác nhận mật khẩu</Label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input id="reg-confirm" type="password" value={regConfirmPassword} onChange={(e) => setRegConfirmPassword(e.target.value)} placeholder="Nhập lại mật khẩu" required maxLength={128} className="pl-10" />
                      </div>
                    </div>

                    <Button type="submit" className="w-full h-11 text-base" disabled={loading}>
                      {loading ? "Đang xử lý..." : "Đăng ký"}
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>
              )}
            </>
          )}

          <p className="text-center text-xs text-muted-foreground mt-8">
            Bằng việc tiếp tục, bạn đồng ý với Điều khoản sử dụng & Chính sách bảo mật
          </p>
        </div>
      </div>
    </div>
  );
}

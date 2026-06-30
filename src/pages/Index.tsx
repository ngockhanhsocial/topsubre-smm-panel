import { Link } from "react-router-dom";
import { safeHtml } from "@/lib/sanitize";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Card, CardContent } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import FloatingSupportWidget from "@/components/FloatingSupportWidget";
import {
  Zap, Shield, Globe, ArrowRight, Star, Clock, CheckCircle2, Sparkles, HelpCircle, PlayCircle,
  Layers, CreditCard, Headphones, Lock, Rocket, ChevronRight, BarChart3,
  Cpu, Gauge, Award, Timer, MousePointerClick, Repeat, ArrowUpRight, Menu, X
} from "lucide-react";
import { useEffect, useState, useMemo } from "react";

export default function Index() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const { data: stats } = useQuery({
    queryKey: ["homepage-stats"],
    queryFn: async () => {
      const [servicesRes, platformsRes, settingsRes] = await Promise.all([
        supabase.from("services").select("id", { count: "exact", head: true }).eq("is_active", true),
        supabase.from("platforms").select("id, name, icon, logo_url, slug").eq("is_active", true).order("sort_order").limit(12),
        supabase.from("site_settings").select("key, value").in("key", [
          "site_name", "hero_title", "hero_badge", "hero_description",
          "cta_title", "cta_description", "footer_text", "footer_copyright",
          "accent_color", "accent_color_2", "logo_url"
        ]),
      ]);
      const settingsMap: Record<string, string> = {};
      (settingsRes.data || []).forEach((s: any) => { settingsMap[s.key] = s.value; });
      return {
        serviceCount: servicesRes.count || 0,
        platforms: platformsRes.data || [],
        settings: settingsMap,
      };
    },
    staleTime: 60000,
  });

  const { data: faqs = [] } = useQuery({
    queryKey: ["homepage-faqs"],
    queryFn: async () => {
      const { data } = await supabase.from("faqs").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
    staleTime: 120000,
  });

  const { data: supportVideos = [] } = useQuery({
    queryKey: ["homepage-videos"],
    queryFn: async () => {
      const { data } = await supabase.from("support_videos").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
    staleTime: 120000,
  });

  const accent = stats?.settings?.accent_color || "hsl(var(--primary))";
  const accent2 = stats?.settings?.accent_color_2 || accent;
  const isCustomAccent = !!stats?.settings?.accent_color;

  const accentStyle = useMemo(() => ({
    gradient: `linear-gradient(135deg, ${accent}, ${accent2})`,
    gradientText: `linear-gradient(135deg, ${accent}, ${accent2})`,
    shadow: isCustomAccent ? `0 20px 60px -15px ${accent}40` : undefined,
    btnShadow: isCustomAccent ? `0 8px 30px -5px ${accent}50` : undefined,
  }), [accent, accent2, isCustomAccent]);

  const highlights = [
    { icon: Gauge, value: "99.9%", label: "Uptime", desc: "Hệ thống hoạt động ổn định" },
    { icon: Timer, value: "<5s", label: "Khởi động", desc: "Bắt đầu xử lý đơn hàng" },
    { icon: Cpu, value: "24/7", label: "Tự động", desc: "Xử lý không ngừng nghỉ" },
    { icon: Award, value: "#1", label: "Uy tín", desc: "Nền tảng hàng đầu VN" },
  ];

  const howItWorks = [
    { step: "01", icon: CreditCard, title: "Đăng ký & Nạp tiền", desc: "Tạo tài khoản miễn phí, nạp tiền qua ngân hàng VN." },
    { step: "02", icon: Layers, title: "Chọn dịch vụ", desc: "Duyệt qua hàng trăm dịch vụ SMM đa nền tảng." },
    { step: "03", icon: Rocket, title: "Đặt đơn tự động", desc: "Nhập link và số lượng, hệ thống xử lý tự động." },
    { step: "04", icon: BarChart3, title: "Theo dõi kết quả", desc: "Xem tiến trình realtime, nhận thông báo hoàn thành." },
  ];

  const features = [
    { icon: Sparkles, title: "Xử lý tự động 24/7", desc: "Đơn hàng được xử lý tức thì, không cần chờ đợi hay can thiệp thủ công." },
    { icon: Shield, title: "Bảo mật tuyệt đối", desc: "Mã hóa SSL, bảo vệ dữ liệu người dùng với tiêu chuẩn cao nhất." },
    { icon: Globe, title: "API mạnh mẽ cho đối tác", desc: "API v2 cho reseller, tích hợp dễ dàng với hệ thống bên thứ ba." },
    { icon: Clock, title: "Tốc độ nhanh chóng", desc: "Khởi động đơn hàng trong vài giây, hoàn thành nhanh hơn đối thủ." },
    { icon: Star, title: "Giá cạnh tranh nhất", desc: "Giá gốc từ nhà cung cấp, cập nhật liên tục, tiết kiệm tối đa chi phí." },
    { icon: Headphones, title: "Hỗ trợ tận tâm 24/7", desc: "Đội ngũ support phản hồi nhanh qua Zalo, Telegram, Ticket." },
  ];

  const whyUs = [
    { icon: MousePointerClick, title: "Giao diện dễ sử dụng", desc: "Thiết kế trực quan, thao tác đơn giản cho cả người mới." },
    { icon: Repeat, title: "Drip-feed & Refill", desc: "Hỗ trợ chia nhỏ đơn hàng và bảo hành tự động." },
    { icon: Lock, title: "Thanh toán an toàn", desc: "Tích hợp nhiều phương thức thanh toán VN phổ biến." },
  ];

  const navLinks = [
    { href: "#features", label: "Tính năng" },
    { href: "#how-it-works", label: "Hướng dẫn" },
    { href: "#platforms", label: "Nền tảng" },
    ...(faqs.length > 0 ? [{ href: "#faq", label: "FAQ" }] : []),
    { href: "/blog", label: "Blog", isRoute: true },
  ];

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      {/* ===== HEADER ===== */}
      <header className={`sticky top-0 z-50 transition-all duration-300 ${scrolled ? "glass border-b shadow-sm" : "bg-transparent"}`}>
        <div className="container mx-auto flex items-center justify-between py-3 px-4">
          <Link to="/" className="flex items-center gap-2.5">
            {stats?.settings?.logo_url ? (
              <img src={stats.settings.logo_url} alt="Logo" className="h-9 w-auto max-w-[140px] object-contain" />
            ) : (
              <>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg" style={{ background: accentStyle.gradient, boxShadow: accentStyle.btnShadow }}>
                  <Zap className="h-5 w-5 text-white" />
                </div>
                <div className="hidden sm:block">
                  <span className="font-bold text-lg tracking-tight block leading-tight">{stats?.settings?.site_name || "SMM Panel"}</span>
                  <span className="text-[10px] text-muted-foreground leading-none">Social Marketing Platform</span>
                </div>
                <span className="sm:hidden font-bold text-lg">{stats?.settings?.site_name || "SMM Panel"}</span>
              </>
            )}
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6">
            {navLinks.map((l) =>
              l.isRoute ? (
                <Link key={l.href} to={l.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors relative group">
                  {l.label}
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 rounded-full transition-all group-hover:w-full" style={{ backgroundColor: accent }} />
                </Link>
              ) : (
                <a key={l.href} href={l.href} className="text-sm text-muted-foreground hover:text-foreground transition-colors relative group">
                  {l.label}
                  <span className="absolute -bottom-1 left-0 w-0 h-0.5 rounded-full transition-all group-hover:w-full" style={{ backgroundColor: accent }} />
                </a>
              )
            )}
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/auth" className="hidden sm:inline-flex">
              <Button variant="ghost" size="sm">Đăng nhập</Button>
            </Link>
            <Link to="/auth">
              <Button size="sm" className="border-0 text-white shadow-lg gap-1.5" style={{ background: accentStyle.gradient, boxShadow: accentStyle.btnShadow }}>
                <Zap className="h-3.5 w-3.5" /> Bắt đầu ngay
              </Button>
            </Link>
            {/* Mobile menu toggle */}
            <Button variant="ghost" size="icon" className="md:hidden h-9 w-9" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t bg-background/95 backdrop-blur-lg animate-in slide-in-from-top-2">
            <div className="container mx-auto px-4 py-4 space-y-2">
              {navLinks.map((l) =>
                l.isRoute ? (
                  <Link key={l.href} to={l.href} onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-muted-foreground hover:text-foreground">
                    {l.label}
                  </Link>
                ) : (
                  <a key={l.href} href={l.href} onClick={() => setMobileMenuOpen(false)} className="block py-2 text-sm text-muted-foreground hover:text-foreground">
                    {l.label}
                  </a>
                )
              )}
            </div>
          </div>
        )}
      </header>

      {/* ===== HERO ===== */}
      <section className="relative py-20 sm:py-28 md:py-36 overflow-hidden">
        {/* Animated background */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-32 -right-32 w-[500px] h-[500px] rounded-full blur-3xl animate-float opacity-20" style={{ backgroundColor: accent }} />
          <div className="absolute -bottom-32 -left-32 w-[400px] h-[400px] rounded-full blur-3xl animate-float opacity-15" style={{ backgroundColor: accent2, animationDelay: "3s" }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] rounded-full blur-3xl opacity-5" style={{ backgroundColor: accent }} />
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBzdHJva2U9ImN1cnJlbnRDb2xvciIgc3Ryb2tlLXdpZHRoPSIwLjUiIG9wYWNpdHk9IjAuMDMiPjxwYXRoIGQ9Ik0wIDQwTDQwIDAiLz48L2c+PC9zdmc+')] opacity-50" />
        </div>

        <div className="container mx-auto px-4 text-center relative z-10">
          <div className="animate-fade-up max-w-4xl mx-auto">
            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold mb-8 border backdrop-blur-sm" style={{ backgroundColor: `${accent}12`, color: accent, borderColor: `${accent}25` }}>
              <Sparkles className="h-4 w-4" />
              {stats?.settings?.hero_badge || "Nền tảng SMM #1 Việt Nam"}
            </div>

            {/* Title */}
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold leading-[1.08] mb-7 tracking-tight">
              {stats?.settings?.hero_title ? (
                <span style={{ background: accentStyle.gradientText, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
                  {stats.settings.hero_title}
                </span>
              ) : (
                <>
                  Tăng tương tác{" "}
                  <span style={{ background: accentStyle.gradientText, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
                    mạng xã hội
                  </span>
                  <br />
                  <span className="text-muted-foreground text-3xl sm:text-4xl md:text-5xl font-bold">dễ dàng & hiệu quả</span>
                </>
              )}
            </h1>

            {/* Description */}
            <p className="text-base sm:text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 leading-relaxed">
              {stats?.settings?.hero_description || "Nền tảng tăng tương tác Facebook, Instagram, TikTok, YouTube hàng đầu. Xử lý tự động, giá tốt nhất thị trường, hoạt động 24/7."}
            </p>

            {/* CTA */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <Link to="/auth">
                <Button size="lg" className="border-0 text-white text-base px-8 h-13 gap-2 w-full sm:w-auto" style={{ background: accentStyle.gradient, boxShadow: `0 12px 40px -10px ${accent}50` }}>
                  Dùng thử miễn phí <ArrowRight className="h-5 w-5" />
                </Button>
              </Link>
              <Link to="/auth">
                <Button variant="outline" size="lg" className="text-base px-8 h-13 w-full sm:w-auto gap-2">
                  <Lock className="h-4 w-4" /> Đăng nhập
                </Button>
              </Link>
            </div>

            {/* Trust badges */}
            <div className="flex flex-wrap items-center justify-center gap-5 mt-10 text-xs text-muted-foreground">
              {[
                { icon: CheckCircle2, text: "Miễn phí đăng ký" },
                { icon: Shield, text: "Bảo mật SSL" },
                { icon: Clock, text: "Hỗ trợ 24/7" },
                { icon: Zap, text: "Xử lý tức thì" },
              ].map((b) => (
                <span key={b.text} className="flex items-center gap-1.5">
                  <b.icon className="h-3.5 w-3.5" style={{ color: accent }} /> {b.text}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ===== HIGHLIGHTS (replaces live stats with member/order count) ===== */}
      <section className="py-10 border-y border-border bg-card/50 relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.02]" style={{ background: accentStyle.gradient }} />
        <div className="container mx-auto px-4 relative">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-8">
            {highlights.map((s, i) => (
              <div key={i} className="text-center animate-fade-up" style={{ animationDelay: `${i * 0.1}s` }}>
                <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-3" style={{ backgroundColor: `${accent}12` }}>
                  <s.icon className="h-5 w-5" style={{ color: accent }} />
                </div>
                <div className="text-2xl sm:text-3xl font-bold text-foreground">{s.value}</div>
                <p className="text-xs font-semibold mt-1">{s.label}</p>
                <p className="text-[10px] text-muted-foreground mt-0.5">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== PLATFORMS ===== */}
      {stats?.platforms && stats.platforms.length > 0 && (
        <section id="platforms" className="py-16 sm:py-20">
          <div className="container mx-auto px-4 text-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium mb-4" style={{ backgroundColor: `${accent}12`, color: accent }}>
              <Globe className="h-4 w-4" /> Đa nền tảng
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3">Hỗ trợ mọi nền tảng</h2>
            <p className="text-muted-foreground max-w-lg mx-auto mb-10">Tăng tương tác trên tất cả mạng xã hội phổ biến nhất hiện nay</p>
            <div className="flex flex-wrap justify-center gap-3 sm:gap-4">
              {stats.platforms.map((p: any) => (
                <div
                  key={p.id}
                  className="inline-flex items-center gap-2.5 px-5 py-3.5 rounded-2xl border border-border bg-card hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 group"
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = `${accent}40`)}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = "")}
                >
                  {p.logo_url ? (
                    <img src={p.logo_url} alt={p.name} className="w-7 h-7 rounded-lg object-contain" />
                  ) : (
                    <span className="text-2xl">{p.icon || "🌐"}</span>
                  )}
                  <span className="font-semibold text-sm">{p.name}</span>
                </div>
              ))}
            </div>
            {stats.serviceCount > 0 && (
              <p className="mt-6 text-sm text-muted-foreground">
                <span className="font-bold" style={{ color: accent }}>{stats.serviceCount}+</span> dịch vụ khả dụng trên tất cả nền tảng
              </p>
            )}
          </div>
        </section>
      )}

      {/* ===== HOW IT WORKS ===== */}
      <section id="how-it-works" className="py-16 sm:py-20 bg-card/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium mb-4" style={{ backgroundColor: `${accent}12`, color: accent }}>
              <Rocket className="h-4 w-4" /> Bắt đầu dễ dàng
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3">Cách hoạt động</h2>
            <p className="text-muted-foreground max-w-lg mx-auto">Chỉ 4 bước đơn giản để bắt đầu tăng tương tác</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto">
            {howItWorks.map((item, i) => (
              <div key={i} className="relative group">
                <Card className="border-border/50 hover:shadow-xl transition-all duration-300 h-full overflow-hidden"
                  onMouseEnter={(e) => (e.currentTarget.style.borderColor = `${accent}30`)}
                  onMouseLeave={(e) => (e.currentTarget.style.borderColor = "")}
                >
                  <CardContent className="p-6 text-center relative">
                    <div className="text-4xl font-black mb-2 opacity-10" style={{ color: accent }}>{item.step}</div>
                    <div className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-all" style={{ backgroundColor: `${accent}12` }}>
                      <item.icon className="h-6 w-6" style={{ color: accent }} />
                    </div>
                    <h3 className="font-bold text-sm mb-2">{item.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                  </CardContent>
                </Card>
                {i < howItWorks.length - 1 && (
                  <ChevronRight className="hidden lg:block absolute top-1/2 -right-4 h-5 w-5 text-muted-foreground/30 -translate-y-1/2" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== FEATURES ===== */}
      <section id="features" className="py-16 sm:py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-14">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium mb-4" style={{ backgroundColor: `${accent}12`, color: accent }}>
              <Star className="h-4 w-4" /> Tính năng vượt trội
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3">Tại sao chọn chúng tôi?</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">Nền tảng SMM uy tín hàng đầu với dịch vụ chất lượng cao</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((f, i) => (
              <Card key={i} className="border-border/50 hover:shadow-xl transition-all duration-300 group overflow-hidden"
                onMouseEnter={(e) => (e.currentTarget.style.borderColor = `${accent}30`)}
                onMouseLeave={(e) => (e.currentTarget.style.borderColor = "")}
              >
                <CardContent className="p-6">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center mb-4 group-hover:scale-110 transition-all" style={{ backgroundColor: `${accent}12` }}>
                    <f.icon className="h-6 w-6" style={{ color: accent }} />
                  </div>
                  <h3 className="font-bold text-base mb-2">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ===== WHY US - NEW SECTION ===== */}
      <section className="py-16 sm:py-20 bg-card/50">
        <div className="container mx-auto px-4">
          <div className="grid lg:grid-cols-2 gap-12 items-center max-w-6xl mx-auto">
            <div>
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium mb-4" style={{ backgroundColor: `${accent}12`, color: accent }}>
                <Award className="h-4 w-4" /> Giải pháp toàn diện
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4">Giải pháp marketing toàn diện cho doanh nghiệp</h2>
              <p className="text-muted-foreground mb-8 leading-relaxed">
                Chúng tôi cung cấp đầy đủ công cụ để bạn tối ưu chiến lược marketing trên mọi nền tảng mạng xã hội.
                Từ tăng follow, like, comment đến views và share — tất cả trong một hệ thống duy nhất.
              </p>
              <div className="space-y-4">
                {whyUs.map((item, i) => (
                  <div key={i} className="flex gap-4 p-4 rounded-xl border border-border/50 bg-background hover:shadow-md transition-all">
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: `${accent}12` }}>
                      <item.icon className="h-5 w-5" style={{ color: accent }} />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm mb-1">{item.title}</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="relative">
              {/* Decorative card stack */}
              <div className="relative space-y-4">
                <Card className="border-border/50 shadow-lg">
                  <CardContent className="p-6">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: accentStyle.gradient }}>
                        <ArrowUpRight className="h-5 w-5 text-white" />
                      </div>
                      <div>
                        <p className="font-bold text-sm">Tăng trưởng nhanh</p>
                        <p className="text-xs text-muted-foreground">Kết quả rõ rệt sau vài phút</p>
                      </div>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div className="h-full rounded-full animate-pulse" style={{ width: "85%", background: accentStyle.gradient }} />
                    </div>
                  </CardContent>
                </Card>
                <div className="grid grid-cols-2 gap-4">
                  <Card className="border-border/50">
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold" style={{ color: accent }}>{stats?.serviceCount || 100}+</p>
                      <p className="text-xs text-muted-foreground mt-1">Dịch vụ</p>
                    </CardContent>
                  </Card>
                  <Card className="border-border/50">
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold" style={{ color: accent }}>{stats?.platforms?.length || 5}+</p>
                      <p className="text-xs text-muted-foreground mt-1">Nền tảng</p>
                    </CardContent>
                  </Card>
                </div>
                <Card className="border-border/50 shadow-lg">
                  <CardContent className="p-4 flex items-center gap-3">
                    <CheckCircle2 className="h-5 w-5 shrink-0" style={{ color: accent }} />
                    <div>
                      <p className="text-sm font-medium">Bảo hành & hoàn tiền</p>
                      <p className="text-xs text-muted-foreground">Cam kết hoàn tiền nếu không đạt yêu cầu</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      {faqs.length > 0 && (
        <section id="faq" className="py-16 sm:py-20">
          <div className="container mx-auto px-4 max-w-3xl">
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium mb-4" style={{ backgroundColor: `${accent}12`, color: accent }}>
                <HelpCircle className="h-4 w-4" /> FAQ
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3">Câu hỏi thường gặp</h2>
              <p className="text-muted-foreground">Giải đáp nhanh các thắc mắc phổ biến</p>
            </div>
            <Card className="border-border/50 shadow-lg">
              <CardContent className="p-4 sm:p-6">
                <Accordion type="single" collapsible className="w-full">
                  {faqs.map((f: any, i: number) => (
                    <AccordionItem key={f.id} value={f.id}>
                      <AccordionTrigger className="text-sm sm:text-base text-left hover:no-underline gap-3">
                        <div className="flex items-center gap-3">
                          <span className="shrink-0 w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center text-white" style={{ backgroundColor: accent }}>
                            {i + 1}
                          </span>
                          <span>{f.question}</span>
                        </div>
                      </AccordionTrigger>
                      <AccordionContent>
                        <div className="pl-10 text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                          {f.answer}
                        </div>
                      </AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </CardContent>
            </Card>
          </div>
        </section>
      )}

      {/* ===== VIDEO ===== */}
      {supportVideos.length > 0 && (
        <section className="py-16 sm:py-20 bg-card/50">
          <div className="container mx-auto px-4">
            <div className="text-center mb-10">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium mb-4" style={{ backgroundColor: `${accent}12`, color: accent }}>
                <PlayCircle className="h-4 w-4" /> Hướng dẫn
              </div>
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-3">Video hỗ trợ</h2>
              <p className="text-muted-foreground">Xem hướng dẫn sử dụng dịch vụ chi tiết</p>
            </div>
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 max-w-5xl mx-auto">
              {supportVideos.map((v: any) => (
                <Card key={v.id} className="overflow-hidden hover:shadow-xl transition-all duration-300 group">
                  <div className="aspect-video bg-muted">
                    {v.video_url ? (
                      <iframe src={v.video_url.replace("watch?v=", "embed/")} className="w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope" allowFullScreen />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <PlayCircle className="h-10 w-10 text-muted-foreground/30" />
                      </div>
                    )}
                  </div>
                  <CardContent className="p-4">
                    <p className="font-semibold text-sm">{v.title}</p>
                    {v.description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{v.description}</p>}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ===== CTA ===== */}
      <section className="py-16 sm:py-20">
        <div className="container mx-auto px-4">
          <div className="relative overflow-hidden rounded-3xl p-8 sm:p-12 md:p-16 text-center" style={{ background: accentStyle.gradient }}>
            <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNSI+PHBhdGggZD0iTTM2IDE4YzAtOS45NC04LjA2LTE4LTE4LTE4UzAgOC4wNiAwIDE4czguMDYgMTggMTggMTggMTgtOC4wNiAxOC0xOHoiLz48L2c+PC9nPjwvc3ZnPg==')] opacity-30" />
            <div className="absolute -top-20 -right-20 w-40 h-40 bg-white/5 rounded-full blur-2xl" />
            <div className="absolute -bottom-20 -left-20 w-60 h-60 bg-white/5 rounded-full blur-2xl" />
            <div className="relative z-10">
              <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-white mb-4">
                {stats?.settings?.cta_title || "Sẵn sàng tăng tương tác?"}
              </h2>
              <p className="text-white/80 max-w-lg mx-auto mb-8 text-base sm:text-lg">
                {stats?.settings?.cta_description || "Đăng ký miễn phí ngay hôm nay và trải nghiệm dịch vụ chất lượng hàng đầu."}
              </p>
              <div className="flex flex-col sm:flex-row gap-3 justify-center">
                <Link to="/auth">
                  <Button size="lg" variant="secondary" className="text-base px-8 h-12 gap-2 shadow-xl w-full sm:w-auto">
                    Tạo tài khoản ngay <ArrowRight className="h-5 w-5" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="border-t border-border py-10 bg-card/50">
        <div className="container mx-auto px-4">
          <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: accentStyle.gradient }}>
                  <Zap className="h-4 w-4 text-white" />
                </div>
                <span className="font-bold text-lg">{stats?.settings?.site_name || "SMM Panel VN"}</span>
              </div>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Nền tảng tăng tương tác mạng xã hội hàng đầu Việt Nam. Tự động, nhanh chóng, giá tốt nhất.
              </p>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-3">Liên kết nhanh</h4>
              <div className="space-y-2">
                <Link to="/auth" className="block text-sm text-muted-foreground hover:text-foreground transition-colors">Đăng ký</Link>
                <Link to="/auth" className="block text-sm text-muted-foreground hover:text-foreground transition-colors">Đăng nhập</Link>
                <a href="#features" className="block text-sm text-muted-foreground hover:text-foreground transition-colors">Tính năng</a>
                <a href="#faq" className="block text-sm text-muted-foreground hover:text-foreground transition-colors">FAQ</a>
                <Link to="/blog" className="block text-sm text-muted-foreground hover:text-foreground transition-colors">Blog</Link>
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-sm mb-3">Nền tảng hỗ trợ</h4>
              <div className="flex flex-wrap gap-2">
                {(stats?.platforms || []).slice(0, 6).map((p: any) => (
                  <span key={p.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted text-xs">
                    {p.icon || "🌐"} {p.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <div className="border-t border-border pt-6 flex flex-col sm:flex-row items-center justify-between gap-2">
            {stats?.settings?.footer_text && (
              <p className="text-xs text-muted-foreground" dangerouslySetInnerHTML={safeHtml(stats.settings.footer_text)} />
            )}
            <p className="text-xs text-muted-foreground">
              {stats?.settings?.footer_copyright || `© ${new Date().getFullYear()} ${stats?.settings?.site_name || "SMM Panel VN"}. All rights reserved.`}
            </p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><Lock className="h-3 w-3" /> SSL Secured</span>
              <span className="flex items-center gap-1"><Shield className="h-3 w-3" /> Safe Payment</span>
            </div>
          </div>
        </div>
      </footer>

      <FloatingSupportWidget />
    </div>
  );
}

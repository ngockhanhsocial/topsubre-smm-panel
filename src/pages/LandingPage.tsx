import { useParams, Link } from "react-router-dom";
import { safeHtml } from "@/lib/sanitize";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ThemeToggle";
import { 
  Zap, ArrowRight, CheckCircle2, Shield, Clock, Star, Package, TrendingUp, ArrowLeft, 
  Rocket, Users, ThumbsUp, Award, ChevronDown, ChevronUp, Sparkles, BarChart3, HeartHandshake
} from "lucide-react";
import { useEffect, useState } from "react";

export default function LandingPage() {
  const { slug } = useParams<{ slug: string }>();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const { data: page, isLoading } = useQuery({
    queryKey: ["landing-page", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("landing_pages")
        .select("*, platforms(name, icon, logo_url), categories(name, icon)")
        .eq("slug", slug!)
        .eq("is_active", true)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!slug,
  });

  const { data: relatedServices = [] } = useQuery({
    queryKey: ["landing-services", page?.platform_id, page?.category_id],
    queryFn: async () => {
      let q = supabase.from("services").select("id, name, price_per_1000, min_quantity, max_quantity, description, server_status").eq("is_active", true);
      if (page?.category_id) q = q.eq("category_id", page.category_id);
      const { data } = await q.order("sort_order").limit(12);
      return data || [];
    },
    enabled: !!page,
  });

  const { data: settings } = useQuery({
    queryKey: ["landing-site-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("key, value").in("key", ["site_name", "og_url", "accent_color"]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 60000,
  });

  // SEO meta tags + JSON-LD
  useEffect(() => {
    if (!page) return;
    const title = page.meta_title || page.title;
    const desc = page.meta_description || page.hero_description || "";
    const url = `${settings?.og_url || window.location.origin}/dich-vu/${page.slug}`;

    document.title = title;
    const setMeta = (attr: string, key: string, content: string) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) { el = document.createElement("meta"); el.setAttribute(attr, key); document.head.appendChild(el); }
      el.content = content;
    };
    setMeta("name", "description", desc);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", desc);
    setMeta("property", "og:url", url);
    setMeta("property", "og:type", "website");
    if (page.featured_image) setMeta("property", "og:image", page.featured_image);

    let jsonLd = document.getElementById("landing-json-ld") as HTMLScriptElement | null;
    if (!jsonLd) { jsonLd = document.createElement("script"); jsonLd.id = "landing-json-ld"; jsonLd.type = "application/ld+json"; document.head.appendChild(jsonLd); }
    jsonLd.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Service",
      "name": page.title,
      "description": desc,
      "url": url,
      "provider": { "@type": "Organization", "name": settings?.site_name || "SMM Panel" },
      ...(page.featured_image ? { "image": page.featured_image } : {}),
      "offers": {
        "@type": "AggregateOffer",
        "priceCurrency": "VND",
        "offerCount": relatedServices.length,
        ...(relatedServices.length > 0 ? {
          "lowPrice": Math.min(...relatedServices.map((s: any) => s.price_per_1000)),
          "highPrice": Math.max(...relatedServices.map((s: any) => s.price_per_1000)),
        } : {})
      }
    });
    return () => { jsonLd?.remove(); };
  }, [page, settings, relatedServices]);

  const formatVND = (n: number) => new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(n);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="relative">
            <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
            <Sparkles className="absolute inset-0 m-auto h-6 w-6 text-primary animate-pulse" />
          </div>
          <p className="text-sm text-muted-foreground animate-pulse">Đang tải...</p>
        </div>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-background gap-4">
        <div className="text-6xl mb-4">🔍</div>
        <h1 className="text-2xl font-bold">Trang không tồn tại</h1>
        <p className="text-muted-foreground">Trang bạn tìm kiếm không tồn tại hoặc đã bị xóa</p>
        <Link to="/"><Button variant="outline" className="gap-2"><ArrowLeft className="h-4 w-4" />Về trang chủ</Button></Link>
      </div>
    );
  }

  const platformInfo = page.platforms as any;
  const categoryInfo = page.categories as any;

  const features = [
    { icon: Rocket, title: "Xử lý tự động 24/7", desc: "Hệ thống tự động hoạt động liên tục, không cần chờ đợi" },
    { icon: Shield, title: "An toàn tuyệt đối", desc: "Bảo mật thông tin, không vi phạm chính sách nền tảng" },
    { icon: Clock, title: "Giao hàng siêu nhanh", desc: "Bắt đầu ngay sau khi đặt hàng, hoàn thành đúng tiến độ" },
    { icon: Star, title: "Giá cả cạnh tranh", desc: "Cam kết giá tốt nhất thị trường với chất lượng hàng đầu" },
    { icon: Users, title: "Hỗ trợ tận tình", desc: "Đội ngũ hỗ trợ 24/7, sẵn sàng giải đáp mọi thắc mắc" },
    { icon: BarChart3, title: "Theo dõi realtime", desc: "Kiểm tra tiến độ đơn hàng theo thời gian thực" },
  ];

  const stats = [
    { value: "10M+", label: "Đơn hàng đã xử lý" },
    { value: "50K+", label: "Khách hàng tin dùng" },
    { value: "99.9%", label: "Tỷ lệ thành công" },
    { value: "24/7", label: "Hỗ trợ khách hàng" },
  ];

  return (
    <div className="min-h-screen bg-background overflow-hidden">
      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b">
        <div className="container mx-auto flex items-center justify-between py-3 px-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center shadow-lg">
              <Zap className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg">{settings?.site_name || "SMM Panel"}</span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to="/auth">
              <Button size="sm" className="gradient-primary border-0 text-primary-foreground shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all">
                Bắt đầu ngay
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section - Premium */}
      <section className="relative py-20 sm:py-32 overflow-hidden">
        {/* Animated background */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/4 -right-32 w-[500px] h-[500px] rounded-full blur-[100px] opacity-20 bg-primary animate-float" />
          <div className="absolute -bottom-32 -left-32 w-[400px] h-[400px] rounded-full blur-[80px] opacity-15 bg-primary" style={{ animationDelay: "3s" }} />
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full blur-[120px] opacity-5 bg-primary" />
          {/* Grid pattern */}
          <div className="absolute inset-0 opacity-[0.02]" style={{ backgroundImage: "radial-gradient(circle, hsl(var(--foreground)) 1px, transparent 1px)", backgroundSize: "24px 24px" }} />
        </div>

        <div className="container mx-auto px-4 text-center relative z-10">
          {/* Platform badge */}
          <div className="inline-flex items-center gap-2 mb-8 animate-fade-up">
            <div className="flex items-center gap-2 px-4 py-2 rounded-full glass border border-primary/20">
              {platformInfo?.logo_url && <img src={platformInfo.logo_url} alt={platformInfo.name} className="w-6 h-6 rounded-lg object-contain" />}
              {platformInfo?.icon && !platformInfo?.logo_url && <span className="text-xl">{platformInfo.icon}</span>}
              {platformInfo?.name && <span className="text-sm font-medium">{platformInfo.name}</span>}
              {categoryInfo && (
                <>
                  <span className="text-muted-foreground">•</span>
                  <span className="text-sm">{categoryInfo.icon} {categoryInfo.name}</span>
                </>
              )}
            </div>
          </div>

          {/* Main heading */}
          <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-extrabold mb-6 leading-[1.1] animate-fade-up" style={{ animationDelay: "0.1s" }}>
            <span className="gradient-text">{page.hero_title || page.title}</span>
          </h1>

          <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto mb-10 animate-fade-up" style={{ animationDelay: "0.2s" }}>
            {page.hero_description}
          </p>

          {/* CTA buttons */}
          <div className="flex flex-col sm:flex-row gap-4 justify-center animate-fade-up" style={{ animationDelay: "0.3s" }}>
            <Link to="/auth">
              <Button size="lg" className="gradient-primary border-0 text-primary-foreground gap-2 px-8 py-6 text-base shadow-2xl shadow-primary/30 hover:shadow-primary/50 transition-all hover:scale-105">
                <Sparkles className="h-5 w-5" />Đặt hàng ngay
                <ArrowRight className="h-5 w-5" />
              </Button>
            </Link>
            <Link to="/pricing">
              <Button variant="outline" size="lg" className="gap-2 px-8 py-6 text-base hover:bg-primary/5">
                Xem bảng giá
              </Button>
            </Link>
          </div>

          {/* Trust badges */}
          <div className="flex flex-wrap items-center justify-center gap-6 mt-12 animate-fade-up" style={{ animationDelay: "0.4s" }}>
            {[
              { icon: CheckCircle2, text: "Tự động 24/7" },
              { icon: Shield, text: "An toàn 100%" },
              { icon: Clock, text: "Giao nhanh chóng" },
              { icon: ThumbsUp, text: "Cam kết chất lượng" },
            ].map(b => (
              <span key={b.text} className="flex items-center gap-2 text-sm text-muted-foreground">
                <b.icon className="h-4 w-4 text-primary" />{b.text}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-12 border-y border-border/50 bg-card/30">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, i) => (
              <div key={i} className="text-center">
                <div className="text-3xl sm:text-4xl font-extrabold gradient-text mb-1">{stat.value}</div>
                <div className="text-sm text-muted-foreground">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-14">
            <Badge className="mb-4 gradient-primary border-0 text-primary-foreground px-4 py-1">Tính năng nổi bật</Badge>
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-3">Tại sao chọn chúng tôi?</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">Dịch vụ chất lượng cao với công nghệ tiên tiến nhất</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {features.map((f, i) => (
              <Card key={i} className="group hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1 border-border/50 overflow-hidden relative">
                <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                <CardContent className="p-6 relative">
                  <div className="w-12 h-12 rounded-2xl gradient-primary flex items-center justify-center mb-4 shadow-lg shadow-primary/20 group-hover:scale-110 transition-transform">
                    <f.icon className="h-6 w-6 text-primary-foreground" />
                  </div>
                  <h3 className="font-bold text-base mb-2">{f.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Content Section */}
      {page.content && (
        <section className="py-16 bg-card/50 border-y border-border/50">
          <div className="container mx-auto px-4 max-w-4xl">
            <div className="prose prose-lg dark:prose-invert max-w-none 
              prose-headings:gradient-text prose-headings:font-extrabold
              prose-a:text-primary prose-a:no-underline hover:prose-a:underline
              prose-strong:text-foreground
              prose-li:marker:text-primary"
              dangerouslySetInnerHTML={safeHtml(page.content)} 
            />
          </div>
        </section>
      )}

      {/* Services Section */}
      {relatedServices.length > 0 && (
        <section className="py-20">
          <div className="container mx-auto px-4">
            <div className="text-center mb-14">
              <Badge className="mb-4 gradient-primary border-0 text-primary-foreground px-4 py-1">Bảng giá dịch vụ</Badge>
              <h2 className="text-3xl sm:text-4xl font-extrabold mb-3">Dịch vụ liên quan</h2>
              <p className="text-muted-foreground">Chọn gói dịch vụ phù hợp với nhu cầu của bạn</p>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 max-w-5xl mx-auto">
              {relatedServices.map((s: any, i: number) => (
                <Card key={s.id} className="group hover:shadow-xl hover:shadow-primary/5 transition-all duration-300 hover:-translate-y-1 border-border/50 overflow-hidden relative">
                  {i === 0 && (
                    <div className="absolute top-0 right-0">
                      <Badge className="rounded-none rounded-bl-lg gradient-primary border-0 text-primary-foreground text-xs">
                        <Star className="h-3 w-3 mr-1" />HOT
                      </Badge>
                    </div>
                  )}
                  <CardContent className="p-6">
                    <h3 className="font-bold text-sm mb-2 line-clamp-2 group-hover:text-primary transition-colors">{s.name}</h3>
                    {s.description && <p className="text-xs text-muted-foreground mb-4 line-clamp-2">{s.description}</p>}
                    
                    <div className="flex items-end gap-1 mb-3">
                      <span className="text-2xl font-extrabold gradient-text">{formatVND(s.price_per_1000)}</span>
                      <span className="text-xs text-muted-foreground mb-1">/1000</span>
                    </div>
                    
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-4">
                      <span className="flex items-center gap-1"><Package className="h-3 w-3" />{s.min_quantity} - {s.max_quantity.toLocaleString()}</span>
                      <Badge variant={s.server_status === "active" ? "default" : "secondary"} className="text-[10px] h-5">
                        {s.server_status === "active" ? "Hoạt động" : s.server_status}
                      </Badge>
                    </div>

                    <Link to="/auth">
                      <Button size="sm" className="w-full gradient-primary border-0 text-primary-foreground gap-1 shadow-md shadow-primary/20 hover:shadow-primary/40 transition-all">
                        Đặt hàng <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* How it works */}
      <section className="py-20 bg-card/30 border-y border-border/50">
        <div className="container mx-auto px-4">
          <div className="text-center mb-14">
            <Badge className="mb-4 gradient-primary border-0 text-primary-foreground px-4 py-1">Hướng dẫn</Badge>
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-3">Cách sử dụng</h2>
            <p className="text-muted-foreground">Chỉ 3 bước đơn giản để bắt đầu</p>
          </div>
          <div className="grid md:grid-cols-3 gap-8 max-w-4xl mx-auto">
            {[
              { step: "01", title: "Đăng ký tài khoản", desc: "Tạo tài khoản miễn phí chỉ trong 30 giây", icon: Users },
              { step: "02", title: "Nạp tiền & chọn dịch vụ", desc: "Nạp tiền nhanh qua ngân hàng, chọn dịch vụ phù hợp", icon: HeartHandshake },
              { step: "03", title: "Nhận kết quả", desc: "Hệ thống tự động xử lý, theo dõi tiến độ realtime", icon: Award },
            ].map((item, i) => (
              <div key={i} className="text-center group">
                <div className="relative inline-flex mb-6">
                  <div className="w-20 h-20 rounded-3xl gradient-primary flex items-center justify-center shadow-xl shadow-primary/20 group-hover:scale-110 transition-transform">
                    <item.icon className="h-8 w-8 text-primary-foreground" />
                  </div>
                  <div className="absolute -top-2 -right-2 w-8 h-8 rounded-full bg-background border-2 border-primary flex items-center justify-center text-xs font-bold text-primary">
                    {item.step}
                  </div>
                </div>
                <h3 className="font-bold text-lg mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-20">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="text-center mb-14">
            <Badge className="mb-4 gradient-primary border-0 text-primary-foreground px-4 py-1">FAQ</Badge>
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-3">Câu hỏi thường gặp</h2>
          </div>
          <div className="space-y-3">
            {[
              { q: "Dịch vụ có an toàn không?", a: "Hoàn toàn an toàn. Chúng tôi sử dụng phương pháp tự nhiên, không vi phạm chính sách của nền tảng. Bảo mật thông tin khách hàng tuyệt đối." },
              { q: "Thời gian xử lý đơn hàng bao lâu?", a: "Hầu hết đơn hàng bắt đầu trong vòng 0-30 phút sau khi thanh toán. Tốc độ hoàn thành tùy thuộc vào từng dịch vụ cụ thể." },
              { q: "Tôi có thể hoàn tiền không?", a: "Chúng tôi hỗ trợ hoàn tiền cho các đơn hàng chưa bắt đầu hoặc không hoàn thành. Vui lòng liên hệ hỗ trợ để được giải quyết." },
              { q: "Thanh toán bằng cách nào?", a: "Chúng tôi hỗ trợ nhiều phương thức thanh toán: chuyển khoản ngân hàng (tự động xác nhận), ví điện tử và nhiều hình thức khác." },
            ].map((faq, i) => (
              <Card 
                key={i} 
                className={`cursor-pointer transition-all duration-200 border-border/50 hover:border-primary/30 ${openFaq === i ? "shadow-lg shadow-primary/5 border-primary/30" : ""}`}
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
              >
                <CardContent className="p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-semibold text-sm">{faq.q}</h3>
                    {openFaq === i ? <ChevronUp className="h-4 w-4 text-primary shrink-0" /> : <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />}
                  </div>
                  {openFaq === i && (
                    <p className="text-sm text-muted-foreground mt-3 leading-relaxed animate-fade-up">{faq.a}</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 relative overflow-hidden">
        <div className="absolute inset-0 gradient-primary opacity-90" />
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle, white 1px, transparent 1px)", backgroundSize: "20px 20px" }} />
        <div className="container mx-auto px-4 text-center relative z-10">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-primary-foreground mb-4">
            Sẵn sàng bắt đầu?
          </h2>
          <p className="text-primary-foreground/80 max-w-xl mx-auto mb-8 text-lg">
            Đăng ký ngay hôm nay và nhận ưu đãi đặc biệt cho khách hàng mới
          </p>
          <Link to="/auth">
            <Button size="lg" variant="secondary" className="gap-2 px-8 py-6 text-base font-bold shadow-2xl hover:scale-105 transition-all">
              <Rocket className="h-5 w-5" />
              Đăng ký miễn phí
              <ArrowRight className="h-5 w-5" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 border-t text-center">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-center gap-2 mb-3">
            <div className="w-8 h-8 rounded-lg gradient-primary flex items-center justify-center">
              <Zap className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold">{settings?.site_name || "SMM Panel"}</span>
          </div>
          <p className="text-sm text-muted-foreground">© {new Date().getFullYear()} {settings?.site_name || "SMM Panel"}. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

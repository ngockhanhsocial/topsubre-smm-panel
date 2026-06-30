import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// Dynamically inject SEO meta tags and analytics scripts from site_settings
export default function DynamicSeoHead() {
  const { data: settings } = useQuery({
    queryKey: ["seo-settings"],
    queryFn: async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("key, value")
        .in("key", [
          "seo_title", "seo_description", "og_title", "og_site_name",
          "og_description", "og_type", "og_url", "og_keywords", "og_image",
          "google_site_verification", "google_analytics_id", "google_tag_manager_id", "google_ads_id",
        ]);
      const map: Record<string, string> = {};
      (data || []).forEach((s) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 60000,
  });

  useEffect(() => {
    if (!settings) return;

    // Title
    if (settings.seo_title) {
      document.title = settings.seo_title;
    }

    // Helper to set/create meta tag
    const setMeta = (attr: string, key: string, content: string) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement("meta");
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    setMeta("name", "description", settings.seo_description || "");
    setMeta("name", "keywords", settings.og_keywords || "");
    setMeta("property", "og:title", settings.og_title || settings.seo_title || "");
    setMeta("property", "og:site_name", settings.og_site_name || "");
    setMeta("property", "og:description", settings.og_description || settings.seo_description || "");
    setMeta("property", "og:type", settings.og_type || "website");
    setMeta("property", "og:url", settings.og_url || "");
    setMeta("property", "og:image", settings.og_image || "");
    setMeta("name", "google-site-verification", settings.google_site_verification || "");

    // Twitter cards mirror OG
    setMeta("name", "twitter:title", settings.og_title || settings.seo_title || "");
    setMeta("name", "twitter:description", settings.og_description || settings.seo_description || "");
    setMeta("name", "twitter:image", settings.og_image || "");

    // Google Analytics
    if (settings.google_analytics_id && !document.getElementById("ga-script")) {
      const script1 = document.createElement("script");
      script1.id = "ga-script";
      script1.async = true;
      script1.src = `https://www.googletagmanager.com/gtag/js?id=${settings.google_analytics_id}`;
      document.head.appendChild(script1);

      const script2 = document.createElement("script");
      script2.id = "ga-config";
      script2.textContent = `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${settings.google_analytics_id}');`;
      document.head.appendChild(script2);
    }

    // Google Tag Manager
    if (settings.google_tag_manager_id && !document.getElementById("gtm-script")) {
      const script = document.createElement("script");
      script.id = "gtm-script";
      script.textContent = `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${settings.google_tag_manager_id}');`;
      document.head.appendChild(script);
    }

    // Google Ads
    if (settings.google_ads_id && !document.getElementById("gads-script")) {
      const script = document.createElement("script");
      script.id = "gads-script";
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${settings.google_ads_id}`;
      document.head.appendChild(script);
    }

    // JSON-LD Structured Data
    let jsonLd = document.getElementById("json-ld-schema") as HTMLScriptElement | null;
    if (!jsonLd) {
      jsonLd = document.createElement("script");
      jsonLd.id = "json-ld-schema";
      jsonLd.type = "application/ld+json";
      document.head.appendChild(jsonLd);
    }
    jsonLd.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebApplication",
      "name": settings.og_site_name || settings.seo_title || "SMM Panel",
      "description": settings.seo_description || "",
      "url": settings.og_url || window.location.origin,
      "applicationCategory": "BusinessApplication",
      "operatingSystem": "Web",
      "offers": {
        "@type": "Offer",
        "category": "Social Media Marketing Services",
        "priceCurrency": "VND"
      },
      "provider": {
        "@type": "Organization",
        "name": settings.og_site_name || "SMM Panel",
        "url": settings.og_url || window.location.origin,
        ...(settings.og_image ? { "logo": settings.og_image } : {})
      }
    });

    // Canonical URL
    if (settings.og_url) {
      let canonical = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
      if (!canonical) {
        canonical = document.createElement("link");
        canonical.rel = "canonical";
        document.head.appendChild(canonical);
      }
      canonical.href = settings.og_url;
    }
  }, [settings]);

  return null;
}

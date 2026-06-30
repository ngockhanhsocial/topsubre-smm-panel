import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/**
 * Converts a hex color (#RRGGBB) to HSL string "H S% L%"
 */
function hexToHSL(hex: string): string | null {
  const c = hex.replace("#", "");
  if (c.length !== 6) return null;
  let r = parseInt(c.substring(0, 2), 16) / 255;
  let g = parseInt(c.substring(2, 4), 16) / 255;
  let b = parseInt(c.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/**
 * Given an HSL string "H S% L%", returns a new HSL with adjusted lightness
 */
function adjustHSL(hsl: string, lightnessOffset: number): string {
  const parts = hsl.match(/(\d+)\s+(\d+)%\s+(\d+)%/);
  if (!parts) return hsl;
  const h = parseInt(parts[1]);
  const s = parseInt(parts[2]);
  const l = Math.max(0, Math.min(100, parseInt(parts[3]) + lightnessOffset));
  return `${h} ${s}% ${l}%`;
}

/**
 * Returns luminance (0-1) from HSL string
 */
function getLuminanceFromHSL(hsl: string): number {
  const parts = hsl.match(/(\d+)\s+(\d+)%\s+(\d+)%/);
  if (!parts) return 0.5;
  return parseInt(parts[3]) / 100;
}

/**
 * Applies global site settings: favicon, toolbar color, menu colors, accent colors.
 * Smart auto-color system: derives all theme tokens from admin accent_color.
 */
export default function SiteSettingsProvider() {
  const { data: settings } = useQuery({
    queryKey: ["global-site-settings"],
    queryFn: async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("key, value")
        .in("key", [
          "favicon_url", "toolbar_color", "menu_color_mode", "menu_custom_color",
          "logo_url", "header_display_mode", "site_name",
          "accent_color", "accent_color_2",
          "menu_text_color", "menu_active_bar_color", "menu_active_bg",
          "font_family",
        ]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 60000,
  });

  // Apply favicon
  useEffect(() => {
    if (!settings?.favicon_url) return;
    let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
    if (!link) {
      link = document.createElement("link");
      link.rel = "icon";
      document.head.appendChild(link);
    }
    link.href = settings.favicon_url;
  }, [settings?.favicon_url]);

  // Smart auto-color system: derive theme tokens from accent_color
  useEffect(() => {
    const root = document.documentElement;

    if (settings?.accent_color) {
      const primaryHSL = hexToHSL(settings.accent_color);
      if (primaryHSL) {
        // Override primary color tokens
        root.style.setProperty("--primary", primaryHSL);
        root.style.setProperty("--ring", primaryHSL);

        // Auto-compute foreground based on luminance
        const lum = getLuminanceFromHSL(primaryHSL);
        root.style.setProperty("--primary-foreground", lum > 0.55 ? "222 47% 11%" : "210 40% 98%");

        // Sidebar tokens
        root.style.setProperty("--sidebar-primary", primaryHSL);
        root.style.setProperty("--sidebar-primary-foreground", lum > 0.55 ? "222 47% 11%" : "0 0% 100%");
        root.style.setProperty("--sidebar-ring", primaryHSL);

        // Legacy brand vars
        root.style.setProperty("--accent-brand", settings.accent_color);
        root.style.setProperty("--accent-brand-light", settings.accent_color + "15");
        root.style.setProperty("--accent-brand-medium", settings.accent_color + "30");
      }
    } else {
      // Remove overrides, revert to CSS defaults
      ["--primary", "--ring", "--primary-foreground",
       "--sidebar-primary", "--sidebar-primary-foreground", "--sidebar-ring",
       "--accent-brand", "--accent-brand-light", "--accent-brand-medium"
      ].forEach(v => root.style.removeProperty(v));
    }

    if (settings?.accent_color_2) {
      const secondaryHSL = hexToHSL(settings.accent_color_2);
      if (secondaryHSL) {
        root.style.setProperty("--accent-brand-2", settings.accent_color_2);
      }
    } else {
      root.style.removeProperty("--accent-brand-2");
    }
  }, [settings?.accent_color, settings?.accent_color_2]);

  // Apply toolbar color
  useEffect(() => {
    if (settings?.toolbar_color) {
      document.documentElement.style.setProperty("--toolbar-color", settings.toolbar_color);
    } else {
      document.documentElement.style.removeProperty("--toolbar-color");
    }
  }, [settings?.toolbar_color]);

  // Apply menu custom color with smart contrast
  useEffect(() => {
    const root = document.documentElement;
    if (settings?.menu_custom_color) {
      root.style.setProperty("--menu-custom-color", settings.menu_custom_color);
      const menuHSL = hexToHSL(settings.menu_custom_color);
      if (menuHSL) {
        root.style.setProperty("--sidebar-background", menuHSL);
        const lum = getLuminanceFromHSL(menuHSL);
        const textColor = lum > 0.5 ? "240 5% 26%" : "240 5% 90%";
        const borderColor = lum > 0.5 ? adjustHSL(menuHSL, -10) : adjustHSL(menuHSL, 10);
        const accentBg = lum > 0.5 ? adjustHSL(menuHSL, -5) : adjustHSL(menuHSL, 8);
        root.style.setProperty("--sidebar-foreground", textColor);
        root.style.setProperty("--sidebar-accent", accentBg);
        root.style.setProperty("--sidebar-accent-foreground", textColor);
        root.style.setProperty("--sidebar-border", borderColor);
        root.style.setProperty("--menu-text-color", lum > 0.5 ? "#1e293b" : "#f1f5f9");
      }
    } else {
      ["--menu-custom-color", "--sidebar-background", "--sidebar-foreground",
       "--sidebar-accent", "--sidebar-accent-foreground", "--sidebar-border", "--menu-text-color"
      ].forEach(v => root.style.removeProperty(v));
    }
    if (settings?.menu_color_mode) {
      root.setAttribute("data-menu-color", settings.menu_color_mode);
    }
  }, [settings?.menu_color_mode, settings?.menu_custom_color]);

  // Apply font family from Google Fonts
  useEffect(() => {
    const fontName = settings?.font_family;
    if (fontName) {
      // Load from Google Fonts
      const linkId = "dynamic-google-font";
      let link = document.getElementById(linkId) as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement("link");
        link.id = linkId;
        link.rel = "stylesheet";
        document.head.appendChild(link);
      }
      link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@300;400;500;600;700&display=swap`;
      document.documentElement.style.setProperty("--font-family-global", `'${fontName}', system-ui, sans-serif`);
      document.body.style.fontFamily = `'${fontName}', system-ui, sans-serif`;
    } else {
      const link = document.getElementById("dynamic-google-font");
      if (link) link.remove();
      document.documentElement.style.removeProperty("--font-family-global");
      document.body.style.removeProperty("font-family");
    }
  }, [settings?.font_family]);

  return null;
}
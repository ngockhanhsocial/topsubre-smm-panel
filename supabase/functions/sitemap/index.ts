import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Content-Type': 'application/xml; charset=utf-8',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const { data: settingsData } = await supabase
      .from("site_settings")
      .select("key, value")
      .in("key", ["og_url", "site_name"]);
    
    const settings: Record<string, string> = {};
    (settingsData || []).forEach((s: any) => { settings[s.key] = s.value; });
    
    const siteUrl = settings.og_url || supabaseUrl.replace('.supabase.co', '.lovable.app');
    
    // Fetch all data in parallel
    const [platforms, categories, blogPosts, landingPages] = await Promise.all([
      supabase.from("platforms").select("slug, created_at").eq("is_active", true).order("sort_order"),
      supabase.from("categories").select("slug, created_at").eq("is_active", true).order("sort_order"),
      supabase.from("blog_posts").select("slug, updated_at, published_at").eq("status", "published").order("published_at", { ascending: false }),
      supabase.from("landing_pages").select("slug, updated_at").eq("is_active", true).order("sort_order"),
    ]);

    const now = new Date().toISOString();

    let xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${siteUrl}/</loc>
    <lastmod>${now}</lastmod>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${siteUrl}/auth</loc>
    <lastmod>${now}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${siteUrl}/blog</loc>
    <lastmod>${now}</lastmod>
    <changefreq>daily</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${siteUrl}/status</loc>
    <lastmod>${now}</lastmod>
    <changefreq>hourly</changefreq>
    <priority>0.6</priority>
  </url>`;

    // Platform pages
    (platforms.data || []).forEach((p: any) => {
      xml += `
  <url>
    <loc>${siteUrl}/services?platform=${p.slug}</loc>
    <lastmod>${p.created_at || now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`;
    });

    // Blog posts
    (blogPosts.data || []).forEach((p: any) => {
      xml += `
  <url>
    <loc>${siteUrl}/blog/${p.slug}</loc>
    <lastmod>${p.updated_at || p.published_at || now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
  </url>`;
    });

    // Landing pages
    (landingPages.data || []).forEach((p: any) => {
      xml += `
  <url>
    <loc>${siteUrl}/dich-vu/${p.slug}</loc>
    <lastmod>${p.updated_at || now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>`;
    });

    xml += `
</urlset>`;

    return new Response(xml, { status: 200, headers: corsHeaders });
  } catch (err) {
    return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>`, {
      status: 200, headers: corsHeaders,
    });
  }
});

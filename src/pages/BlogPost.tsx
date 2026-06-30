import { useEffect } from "react";
import { safeHtml } from "@/lib/sanitize";
import { useParams, Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { ChevronLeft, Clock, Eye, Tag, FileText, Star, Loader2 } from "lucide-react";

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function BlogPost() {
  const { slug } = useParams();

  const { data: post, isLoading } = useQuery({
    queryKey: ["blog-post", slug],
    queryFn: async () => {
      const { data } = await (supabase as any).from("blog_posts")
        .select("*, blog_categories(name, slug)")
        .eq("slug", slug)
        .eq("status", "published")
        .single();
      return data;
    },
    enabled: !!slug,
  });

  const { data: relatedPosts = [] } = useQuery({
    queryKey: ["blog-related", post?.category_id, post?.id],
    queryFn: async () => {
      if (!post?.category_id) return [];
      const { data } = await (supabase as any).from("blog_posts")
        .select("id, title, slug, featured_image, published_at")
        .eq("status", "published")
        .eq("category_id", post.category_id)
        .neq("id", post.id)
        .order("published_at", { ascending: false })
        .limit(4);
      return data || [];
    },
    enabled: !!post?.category_id,
  });

  const { data: siteSettings } = useQuery({
    queryKey: ["blog-site-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("key, value").in("key", ["site_name", "logo_url"]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 300000,
  });

  // Increment view count
  useEffect(() => {
    if (post?.id) {
      (supabase as any).from("blog_posts")
        .update({ view_count: (post.view_count || 0) + 1 })
        .eq("id", post.id)
        .then(() => {});
    }
  }, [post?.id]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
        <FileText className="h-12 w-12 text-muted-foreground/30" />
        <p className="text-muted-foreground">Bài viết không tồn tại hoặc chưa được xuất bản.</p>
        <Link to="/blog"><Button variant="outline" className="gap-2"><ChevronLeft className="h-4 w-4" /> Quay lại Blog</Button></Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-background/95 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            {siteSettings?.logo_url ? (
              <img src={siteSettings.logo_url} alt="Logo" className="h-8 w-auto" />
            ) : (
              <span className="font-bold text-lg">{siteSettings?.site_name || "Blog"}</span>
            )}
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/blog"><Button variant="ghost" size="sm" className="gap-1.5"><ChevronLeft className="h-3.5 w-3.5" /> Blog</Button></Link>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Meta info */}
        {post.meta_title && (
          <title>{post.meta_title}</title>
        )}

        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-6">
          <Link to="/blog" className="hover:text-primary transition-colors">Blog</Link>
          <span>/</span>
          {post.blog_categories?.name && (
            <>
              <Link to={`/blog?category=${post.blog_categories.slug}`} className="hover:text-primary transition-colors">
                {post.blog_categories.name}
              </Link>
              <span>/</span>
            </>
          )}
          <span className="text-foreground truncate">{post.title}</span>
        </div>

        {/* Featured Image */}
        {post.featured_image && (
          <div className="mb-6 rounded-xl overflow-hidden">
            <img src={post.featured_image} alt={post.title} className="w-full max-h-[400px] object-cover" />
          </div>
        )}

        {/* Title */}
        <h1 className="text-2xl sm:text-3xl font-bold mb-4">{post.title}</h1>

        {/* Meta */}
        <div className="flex items-center gap-3 flex-wrap mb-6">
          {post.is_featured && (
            <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30 text-xs">
              <Star className="h-3 w-3 mr-1" /> Nổi bật
            </Badge>
          )}
          {post.blog_categories?.name && (
            <Badge variant="outline" className="text-xs">{post.blog_categories.name}</Badge>
          )}
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" /> {formatDate(post.published_at || post.created_at)}
          </span>
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Eye className="h-3 w-3" /> {post.view_count} lượt xem
          </span>
        </div>

        {post.excerpt && (
          <div className="p-4 rounded-lg bg-muted/50 border mb-6">
            <p className="text-sm text-muted-foreground italic">{post.excerpt}</p>
          </div>
        )}

        <Separator className="mb-6" />

        {/* Content */}
        <article
          className="prose prose-sm sm:prose max-w-none dark:prose-invert"
          dangerouslySetInnerHTML={safeHtml(post.content)}
        />

        {/* Tags */}
        {post.tags?.length > 0 && (
          <div className="mt-8 flex items-center gap-2 flex-wrap">
            <Tag className="h-4 w-4 text-muted-foreground" />
            {post.tags.map((tag: string) => (
              <Badge key={tag} variant="secondary" className="text-xs">{tag}</Badge>
            ))}
          </div>
        )}

        {/* Related Posts */}
        {relatedPosts.length > 0 && (
          <div className="mt-12">
            <Separator className="mb-6" />
            <h2 className="font-bold text-lg mb-4">Bài viết liên quan</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {relatedPosts.map((rp: any) => (
                <Link key={rp.id} to={`/blog/${rp.slug}`}>
                  <Card className="overflow-hidden hover:shadow-md transition-shadow group">
                    <CardContent className="p-0">
                      {rp.featured_image && (
                        <img src={rp.featured_image} alt="" className="w-full h-32 object-cover group-hover:scale-105 transition-transform" />
                      )}
                      <div className="p-3">
                        <h3 className="font-semibold text-sm line-clamp-2 group-hover:text-primary transition-colors">{rp.title}</h3>
                        <p className="text-[10px] text-muted-foreground mt-1">{formatDate(rp.published_at)}</p>
                      </div>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="mt-8 text-center">
          <Link to="/blog"><Button variant="outline" className="gap-2"><ChevronLeft className="h-4 w-4" /> Xem tất cả bài viết</Button></Link>
        </div>
      </main>

      <footer className="border-t border-border mt-12 py-6 text-center text-xs text-muted-foreground">
        <p>© {new Date().getFullYear()} {siteSettings?.site_name || "SMM Panel"}. All rights reserved.</p>
      </footer>
    </div>
  );
}

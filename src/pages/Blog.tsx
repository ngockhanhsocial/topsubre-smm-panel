import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Link, useSearchParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  FileText, Search, Clock, Eye, ArrowRight, Tag, ChevronLeft, Star, User
} from "lucide-react";
import { Loader2 } from "lucide-react";

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });

export default function Blog() {
  const [searchParams] = useSearchParams();
  const categorySlug = searchParams.get("category");
  const [search, setSearch] = useState("");

  const { data: posts = [], isLoading } = useQuery({
    queryKey: ["blog-posts-public"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("blog_posts")
        .select("id, title, slug, excerpt, featured_image, category_id, tags, view_count, is_featured, published_at, created_at, blog_categories(name, slug)")
        .eq("status", "published")
        .order("is_featured", { ascending: false })
        .order("published_at", { ascending: false });
      return data || [];
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["blog-categories-public"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("blog_categories")
        .select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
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

  const filteredPosts = posts.filter((p: any) => {
    const matchSearch = !search || p.title?.toLowerCase().includes(search.toLowerCase());
    const matchCat = !categorySlug || p.blog_categories?.slug === categorySlug;
    return matchSearch && matchCat;
  });

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-background/95 backdrop-blur-md sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            {siteSettings?.logo_url ? (
              <img src={siteSettings.logo_url} alt="Logo" className="h-8 w-auto" />
            ) : (
              <span className="font-bold text-lg">{siteSettings?.site_name || "Blog"}</span>
            )}
          </Link>
          <div className="flex items-center gap-3">
            <Link to="/"><Button variant="ghost" size="sm" className="gap-1.5"><ChevronLeft className="h-3.5 w-3.5" /> Trang chủ</Button></Link>
            <Link to="/auth"><Button size="sm" variant="outline">Đăng nhập</Button></Link>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Hero */}
        <div className="text-center mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold mb-3">
            <FileText className="inline h-8 w-8 text-primary mr-2" />
            Blog & Tin tức
          </h1>
          <p className="text-muted-foreground max-w-lg mx-auto">
            Cập nhật kiến thức, thủ thuật và tin tức mới nhất về Social Media Marketing.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Main content */}
          <div className="lg:col-span-3 space-y-4">
            {/* Search */}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm kiếm bài viết..." className="pl-9" />
            </div>

            {categorySlug && (
              <div className="flex items-center gap-2">
                <Badge variant="secondary">Danh mục: {categorySlug}</Badge>
                <Link to="/blog"><Button variant="ghost" size="sm" className="text-xs">Xóa bộ lọc</Button></Link>
              </div>
            )}

            {isLoading ? (
              <div className="flex justify-center py-16"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>
            ) : filteredPosts.length === 0 ? (
              <div className="text-center py-16">
                <FileText className="h-12 w-12 mx-auto text-muted-foreground/30 mb-4" />
                <p className="text-muted-foreground">Chưa có bài viết nào.</p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredPosts.map((post: any) => (
                  <Link key={post.id} to={`/blog/${post.slug}`}>
                    <Card className="overflow-hidden hover:shadow-lg transition-shadow group cursor-pointer">
                      <CardContent className="p-0">
                        <div className="flex flex-col sm:flex-row">
                          {post.featured_image && (
                            <div className="sm:w-48 h-40 sm:h-auto shrink-0 overflow-hidden">
                              <img
                                src={post.featured_image}
                                alt={post.title}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            </div>
                          )}
                          <div className="p-4 sm:p-5 flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2 flex-wrap">
                              {post.is_featured && (
                                <Badge className="bg-yellow-500/10 text-yellow-600 border-yellow-500/30 text-[10px]">
                                  <Star className="h-3 w-3 mr-0.5" /> Nổi bật
                                </Badge>
                              )}
                              {post.blog_categories?.name && (
                                <Badge variant="outline" className="text-[10px]">{post.blog_categories.name}</Badge>
                              )}
                            </div>
                            <h2 className="font-bold text-lg mb-1.5 group-hover:text-primary transition-colors line-clamp-2">
                              {post.title}
                            </h2>
                            <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{post.excerpt}</p>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> {formatDate(post.published_at || post.created_at)}</span>
                              <span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {post.view_count}</span>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            <Card>
              <CardContent className="p-4">
                <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                  <Tag className="h-4 w-4 text-primary" /> Danh mục
                </h3>
                <div className="space-y-1">
                  <Link to="/blog">
                    <Button variant={!categorySlug ? "secondary" : "ghost"} size="sm" className="w-full justify-start text-xs">
                      Tất cả
                    </Button>
                  </Link>
                  {categories.map((cat: any) => (
                    <Link key={cat.id} to={`/blog?category=${cat.slug}`}>
                      <Button
                        variant={categorySlug === cat.slug ? "secondary" : "ghost"}
                        size="sm"
                        className="w-full justify-start text-xs"
                      >
                        {cat.name}
                      </Button>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Featured posts */}
            {posts.filter((p: any) => p.is_featured).length > 0 && (
              <Card>
                <CardContent className="p-4">
                  <h3 className="font-semibold text-sm mb-3 flex items-center gap-2">
                    <Star className="h-4 w-4 text-yellow-500" /> Nổi bật
                  </h3>
                  <div className="space-y-2">
                    {posts.filter((p: any) => p.is_featured).slice(0, 5).map((post: any) => (
                      <Link key={post.id} to={`/blog/${post.slug}`} className="block">
                        <p className="text-xs font-medium hover:text-primary transition-colors line-clamp-2">{post.title}</p>
                        <p className="text-[10px] text-muted-foreground">{formatDate(post.published_at || post.created_at)}</p>
                      </Link>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-12 py-6 text-center text-xs text-muted-foreground">
        <p>© {new Date().getFullYear()} {siteSettings?.site_name || "SMM Panel"}. All rights reserved.</p>
      </footer>
    </div>
  );
}

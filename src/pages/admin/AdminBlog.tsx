import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import RichTextEditor from "@/components/RichTextEditor";
import {
  FileText, Plus, Edit, Trash2, Eye, Search, Loader2, Save,
  ArrowLeft, Image, Tag, Clock, Folder, BarChart3, Star
} from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const formatDate = (d: string) =>
  new Date(d).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", year: "numeric" });

export default function AdminBlog() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState("posts");
  const [editing, setEditing] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Categories
  const [catEditing, setCatEditing] = useState<any>(null);
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");

  // Post form
  const [form, setForm] = useState({
    title: "", slug: "", excerpt: "", content: "", featured_image: "",
    category_id: "", status: "draft", meta_title: "", meta_description: "",
    tags: "", is_featured: false,
  });

  const { data: posts = [], isLoading } = useQuery({
    queryKey: ["admin-blog-posts"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("blog_posts")
        .select("*, blog_categories(name)")
        .order("created_at", { ascending: false });
      return data || [];
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["admin-blog-categories"],
    queryFn: async () => {
      const { data } = await (supabase as any).from("blog_categories")
        .select("*").order("sort_order");
      return data || [];
    },
  });

  const filteredPosts = posts.filter((p: any) =>
    p.title?.toLowerCase().includes(search.toLowerCase())
  );

  const openEditor = (post?: any) => {
    if (post) {
      setForm({
        title: post.title || "", slug: post.slug || "", excerpt: post.excerpt || "",
        content: post.content || "", featured_image: post.featured_image || "",
        category_id: post.category_id || "", status: post.status || "draft",
        meta_title: post.meta_title || "", meta_description: post.meta_description || "",
        tags: (post.tags || []).join(", "), is_featured: post.is_featured || false,
      });
      setEditing(post);
    } else {
      setForm({
        title: "", slug: "", excerpt: "", content: "", featured_image: "",
        category_id: "", status: "draft", meta_title: "", meta_description: "",
        tags: "", is_featured: false,
      });
      setEditing({ isNew: true });
    }
  };

  const generateSlug = (title: string) =>
    title.toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/Đ/g, "D")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const handleSavePost = async () => {
    if (!form.title.trim()) {
      toast({ title: "Vui lòng nhập tiêu đề", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const slug = form.slug || generateSlug(form.title);
      const tagsArr = form.tags.split(",").map(t => t.trim()).filter(Boolean);
      const payload = {
        title: form.title, slug, excerpt: form.excerpt, content: form.content,
        featured_image: form.featured_image, category_id: form.category_id || null,
        status: form.status, meta_title: form.meta_title, meta_description: form.meta_description,
        tags: tagsArr, is_featured: form.is_featured,
        published_at: form.status === "published" ? new Date().toISOString() : null,
        author_id: user!.id,
      };

      if (editing?.isNew) {
        const { error } = await (supabase as any).from("blog_posts").insert(payload);
        if (error) throw error;
        toast({ title: "Tạo bài viết thành công!" });
      } else {
        const { error } = await (supabase as any).from("blog_posts").update(payload).eq("id", editing.id);
        if (error) throw error;
        toast({ title: "Cập nhật bài viết thành công!" });
      }
      queryClient.invalidateQueries({ queryKey: ["admin-blog-posts"] });
      setEditing(null);
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    }
    setSaving(false);
  };

  const handleDeletePost = async () => {
    if (!deleteId) return;
    const { error } = await (supabase as any).from("blog_posts").delete().eq("id", deleteId);
    if (error) toast({ title: "Lỗi", description: error.message, variant: "destructive" });
    else toast({ title: "Đã xóa bài viết" });
    setDeleteId(null);
    queryClient.invalidateQueries({ queryKey: ["admin-blog-posts"] });
  };

  const handleSaveCategory = async () => {
    if (!catName.trim()) return;
    const slug = catSlug || generateSlug(catName);
    try {
      if (catEditing?.id) {
        const { error } = await (supabase as any).from("blog_categories")
          .update({ name: catName, slug, description: catDesc }).eq("id", catEditing.id);
        if (error) throw error;
      } else {
        const { error } = await (supabase as any).from("blog_categories")
          .insert({ name: catName, slug, description: catDesc });
        if (error) throw error;
      }
      toast({ title: "Lưu danh mục thành công!" });
      setCatEditing(null); setCatName(""); setCatSlug(""); setCatDesc("");
      queryClient.invalidateQueries({ queryKey: ["admin-blog-categories"] });
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    }
  };

  const handleDeleteCategory = async (id: string) => {
    await (supabase as any).from("blog_categories").delete().eq("id", id);
    queryClient.invalidateQueries({ queryKey: ["admin-blog-categories"] });
    toast({ title: "Đã xóa danh mục" });
  };

  // Post Editor View
  if (editing) {
    return (
      <AdminLayout>
        <div className="space-y-4 max-w-4xl mx-auto">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" onClick={() => setEditing(null)}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-xl font-bold">{editing.isNew ? "Tạo bài viết mới" : "Chỉnh sửa bài viết"}</h1>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Main content */}
            <div className="lg:col-span-2 space-y-4">
              <Card>
                <CardContent className="p-4 space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Tiêu đề *</label>
                    <Input
                      value={form.title}
                      onChange={(e) => {
                        setForm({ ...form, title: e.target.value, slug: form.slug || generateSlug(e.target.value) });
                      }}
                      placeholder="Nhập tiêu đề bài viết..."
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Slug (URL)</label>
                    <Input
                      value={form.slug}
                      onChange={(e) => setForm({ ...form, slug: e.target.value })}
                      placeholder="ten-bai-viet"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Mô tả ngắn</label>
                    <Textarea
                      value={form.excerpt}
                      onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
                      placeholder="Tóm tắt nội dung bài viết..."
                      rows={3}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Nội dung</label>
                    <RichTextEditor
                      value={form.content}
                      onChange={(v) => setForm({ ...form, content: v })}
                      minHeight="300px"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* SEO */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Search className="h-4 w-4 text-primary" /> SEO
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div>
                    <label className="text-xs text-muted-foreground">Meta Title</label>
                    <Input value={form.meta_title} onChange={(e) => setForm({ ...form, meta_title: e.target.value })} placeholder="SEO Title" />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground">Meta Description</label>
                    <Textarea value={form.meta_description} onChange={(e) => setForm({ ...form, meta_description: e.target.value })} placeholder="SEO Description" rows={2} />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="space-y-4">
              <Card>
                <CardContent className="p-4 space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Trạng thái</label>
                    <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="draft">Nháp</SelectItem>
                        <SelectItem value="published">Xuất bản</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Danh mục</label>
                    <Select value={form.category_id} onValueChange={(v) => setForm({ ...form, category_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Chọn danh mục" /></SelectTrigger>
                      <SelectContent>
                        {categories.map((c: any) => (
                          <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Ảnh đại diện (URL)</label>
                    <Input value={form.featured_image} onChange={(e) => setForm({ ...form, featured_image: e.target.value })} placeholder="https://..." />
                    {form.featured_image && (
                      <img src={form.featured_image} alt="Preview" className="mt-2 rounded-lg max-h-40 object-cover w-full" />
                    )}
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Tags (cách nhau bởi dấu phẩy)</label>
                    <Input value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} placeholder="seo, marketing, smm" />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="text-sm font-medium">Bài viết nổi bật</label>
                    <Switch checked={form.is_featured} onCheckedChange={(v) => setForm({ ...form, is_featured: v })} />
                  </div>
                  <Button onClick={handleSavePost} disabled={saving} className="w-full gap-2">
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    {form.status === "published" ? "Xuất bản" : "Lưu nháp"}
                  </Button>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout>
      <div className="space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-xl font-bold flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" /> Quản lý Blog
          </h1>
          <Button onClick={() => openEditor()} className="gap-2">
            <Plus className="h-4 w-4" /> Tạo bài viết
          </Button>
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="posts" className="gap-1.5"><FileText className="h-3.5 w-3.5" /> Bài viết ({posts.length})</TabsTrigger>
            <TabsTrigger value="categories" className="gap-1.5"><Folder className="h-3.5 w-3.5" /> Danh mục ({categories.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="posts" className="space-y-3">
            <div className="relative max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm bài viết..." className="pl-9" />
            </div>

            {isLoading ? (
              <div className="flex justify-center py-12"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
            ) : filteredPosts.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>Chưa có bài viết nào</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredPosts.map((post: any) => (
                  <Card key={post.id} className="overflow-hidden">
                    <CardContent className="p-3 sm:p-4">
                      <div className="flex items-start gap-3">
                        {post.featured_image && (
                          <img src={post.featured_image} alt="" className="w-16 h-16 rounded-lg object-cover shrink-0 hidden sm:block" />
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <h3 className="font-semibold text-sm truncate">{post.title}</h3>
                            {post.is_featured && <Star className="h-3.5 w-3.5 text-yellow-500 shrink-0" />}
                          </div>
                          <p className="text-xs text-muted-foreground line-clamp-1 mb-2">{post.excerpt || "Không có mô tả"}</p>
                          <div className="flex items-center gap-2 flex-wrap">
                            <Badge variant={post.status === "published" ? "default" : "secondary"} className="text-[10px]">
                              {post.status === "published" ? "Đã xuất bản" : "Nháp"}
                            </Badge>
                            {post.blog_categories?.name && (
                              <Badge variant="outline" className="text-[10px]">{post.blog_categories.name}</Badge>
                            )}
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {formatDate(post.created_at)}
                            </span>
                            <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                              <Eye className="h-3 w-3" /> {post.view_count}
                            </span>
                          </div>
                        </div>
                        <div className="flex gap-1 shrink-0">
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditor(post)}>
                            <Edit className="h-3.5 w-3.5" />
                          </Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(post.id)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="categories" className="space-y-3">
            <Card>
              <CardContent className="p-4 space-y-3">
                <h3 className="font-semibold text-sm">{catEditing?.id ? "Sửa danh mục" : "Thêm danh mục"}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="Tên danh mục" />
                  <Input value={catSlug} onChange={(e) => setCatSlug(e.target.value)} placeholder="Slug (tự tạo)" />
                  <Input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Mô tả (tùy chọn)" />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={handleSaveCategory} className="gap-1.5">
                    <Save className="h-3.5 w-3.5" /> Lưu
                  </Button>
                  {catEditing?.id && (
                    <Button size="sm" variant="outline" onClick={() => { setCatEditing(null); setCatName(""); setCatSlug(""); setCatDesc(""); }}>
                      Hủy
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="space-y-2">
              {categories.map((cat: any) => (
                <Card key={cat.id}>
                  <CardContent className="p-3 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{cat.name}</p>
                      <p className="text-xs text-muted-foreground">/{cat.slug} — {cat.description || "Không có mô tả"}</p>
                    </div>
                    <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => {
                        setCatEditing(cat); setCatName(cat.name); setCatSlug(cat.slug); setCatDesc(cat.description || "");
                      }}>
                        <Edit className="h-3.5 w-3.5" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => handleDeleteCategory(cat.id)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
              {categories.length === 0 && (
                <p className="text-center text-muted-foreground text-sm py-8">Chưa có danh mục nào</p>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Delete Confirm */}
        <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Xóa bài viết?</AlertDialogTitle>
              <AlertDialogDescription>Bài viết sẽ bị xóa vĩnh viễn.</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Hủy</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeletePost} className="bg-destructive text-destructive-foreground">Xóa</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AdminLayout>
  );
}

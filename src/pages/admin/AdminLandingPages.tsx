import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { FileText, Plus, Edit, Trash2, ExternalLink, Globe, Sparkles, Loader2 } from "lucide-react";
import SweetAlert from "@/components/SweetAlert";
import RichTextEditor from "@/components/RichTextEditor";

export default function AdminLandingPages() {
  const { toast } = useToast();
  const [pages, setPages] = useState<any[]>([]);
  const [platforms, setPlatforms] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialog, setDialog] = useState(false);
  const [editItem, setEditItem] = useState<any>(null);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [form, setForm] = useState({
    title: "", slug: "", meta_title: "", meta_description: "",
    hero_title: "", hero_description: "", content: "", featured_image: "",
    platform_id: "", category_id: "", is_active: true, sort_order: "0"
  });
  const [alert, setAlert] = useState<{ open: boolean; type: "success" | "error"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    const [pagesRes, platformsRes, categoriesRes] = await Promise.all([
      supabase.from("landing_pages").select("*, platforms(name, icon), categories(name)").order("sort_order"),
      supabase.from("platforms").select("id, name, icon").eq("is_active", true).order("sort_order"),
      supabase.from("categories").select("id, name").eq("is_active", true).order("sort_order"),
    ]);
    setPages(pagesRes.data || []);
    setPlatforms(platformsRes.data || []);
    setCategories(categoriesRes.data || []);
    setLoading(false);
  };

  const generateSlug = (title: string) =>
    title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/Đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

  const openDialog = (p?: any) => {
    setEditItem(p || null);
    setForm({
      title: p?.title || "", slug: p?.slug || "",
      meta_title: p?.meta_title || "", meta_description: p?.meta_description || "",
      hero_title: p?.hero_title || "", hero_description: p?.hero_description || "",
      content: p?.content || "", featured_image: p?.featured_image || "",
      platform_id: p?.platform_id || "", category_id: p?.category_id || "",
      is_active: p?.is_active ?? true, sort_order: String(p?.sort_order || 0),
    });
    setDialog(true);
  };

  const generateWithAI = async () => {
    if (!form.title) {
      toast({ title: "Lỗi", description: "Vui lòng nhập tiêu đề trước khi tạo nội dung AI", variant: "destructive" });
      return;
    }
    setAiGenerating(true);
    try {
      const platformName = platforms.find(p => p.id === form.platform_id)?.name || "";
      const categoryName = categories.find(c => c.id === form.category_id)?.name || "";
      
      const { data, error } = await supabase.functions.invoke("generate-landing-content", {
        body: { serviceName: form.title, platformName, categoryName },
      });

      if (error) throw error;
      if (!data?.success) throw new Error(data?.error || "AI generation failed");

      const ai = data.data;
      setForm(prev => ({
        ...prev,
        hero_title: ai.hero_title || prev.hero_title,
        hero_description: ai.hero_description || prev.hero_description,
        meta_title: ai.meta_title || prev.meta_title,
        meta_description: ai.meta_description || prev.meta_description,
        content: ai.content || prev.content,
      }));

      toast({ title: "✨ AI đã tạo nội dung!", description: "Nội dung SEO đã được tạo. Bạn có thể chỉnh sửa trước khi lưu." });
    } catch (e: any) {
      toast({ title: "Lỗi AI", description: e.message || "Không thể tạo nội dung", variant: "destructive" });
    } finally {
      setAiGenerating(false);
    }
  };

  const save = async () => {
    const payload = {
      title: form.title, slug: form.slug || generateSlug(form.title),
      meta_title: form.meta_title, meta_description: form.meta_description,
      hero_title: form.hero_title, hero_description: form.hero_description,
      content: form.content, featured_image: form.featured_image,
      platform_id: form.platform_id || null, category_id: form.category_id || null,
      is_active: form.is_active, sort_order: parseInt(form.sort_order) || 0,
    };
    const { error } = editItem
      ? await supabase.from("landing_pages").update(payload).eq("id", editItem.id)
      : await supabase.from("landing_pages").insert(payload);
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
      return;
    }
    setAlert({ open: true, type: "success", title: editItem ? "Đã cập nhật" : "Đã tạo trang", description: `"${form.title}" đã được lưu` });
    setDialog(false);
    fetchAll();
  };

  const remove = async (id: string) => {
    await supabase.from("landing_pages").delete().eq("id", id);
    setAlert({ open: true, type: "success", title: "Đã xóa", description: "Landing page đã được xóa" });
    fetchAll();
  };

  return (
    <AdminLayout>
      <SweetAlert open={alert.open} type={alert.type} title={alert.title} description={alert.description} onClose={() => setAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-4 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-primary/10"><FileText className="h-5 w-5 text-primary" /></div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold">Landing Pages</h1>
              <p className="text-xs sm:text-sm text-muted-foreground">Trang giới thiệu dịch vụ cho SEO — hỗ trợ AI</p>
            </div>
          </div>
          <Button onClick={() => openDialog()}><Plus className="h-4 w-4 mr-2" />Tạo trang mới</Button>
        </div>

        <Card>
          <CardContent className="p-0">
            {/* Mobile */}
            <div className="space-y-2 p-3 md:hidden">
              {pages.length === 0 ? (
                <div className="py-8 text-center text-muted-foreground">
                  <Globe className="h-8 w-8 mx-auto mb-2 opacity-30" />
                  <p>Chưa có landing page nào</p>
                </div>
              ) : pages.map(p => (
                <div key={p.id} className="p-3 rounded-lg border border-border/50">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-medium text-sm">{p.title}</span>
                    {p.is_active ? <Badge>Active</Badge> : <Badge variant="secondary">Draft</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground mb-2">/dich-vu/{p.slug}</p>
                  <div className="flex gap-1 justify-end">
                    <Button size="sm" variant="ghost" className="h-7" asChild><a href={`/dich-vu/${p.slug}`} target="_blank"><ExternalLink className="h-3 w-3" /></a></Button>
                    <Button size="sm" variant="ghost" className="h-7" onClick={() => openDialog(p)}><Edit className="h-3 w-3" /></Button>
                    <Button size="sm" variant="ghost" className="h-7 text-destructive" onClick={() => remove(p.id)}><Trash2 className="h-3 w-3" /></Button>
                  </div>
                </div>
              ))}
            </div>
            {/* Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Tiêu đề</TableHead>
                    <TableHead>Slug</TableHead>
                    <TableHead>Nền tảng</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Thứ tự</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pages.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Chưa có landing page nào</TableCell></TableRow>
                  ) : pages.map(p => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.title}</TableCell>
                      <TableCell className="text-muted-foreground text-xs">/dich-vu/{p.slug}</TableCell>
                      <TableCell>{(p.platforms as any)?.icon} {(p.platforms as any)?.name || "—"}</TableCell>
                      <TableCell>{p.is_active ? <Badge>Active</Badge> : <Badge variant="secondary">Draft</Badge>}</TableCell>
                      <TableCell>{p.sort_order}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8" asChild><a href={`/dich-vu/${p.slug}`} target="_blank"><ExternalLink className="h-4 w-4" /></a></Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => openDialog(p)}><Edit className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => remove(p.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={dialog} onOpenChange={setDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editItem ? "Sửa Landing Page" : "Tạo Landing Page mới"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Tiêu đề *</Label>
                <Input value={form.title} onChange={e => { setForm({ ...form, title: e.target.value, slug: form.slug || generateSlug(e.target.value) }); }} placeholder="Mua Like Facebook giá rẻ" />
              </div>
              <div className="space-y-2">
                <Label>Slug (URL)</Label>
                <Input value={form.slug} onChange={e => setForm({ ...form, slug: e.target.value })} placeholder="mua-like-facebook" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nền tảng</Label>
                <Select value={form.platform_id} onValueChange={v => setForm({ ...form, platform_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Chọn nền tảng" /></SelectTrigger>
                  <SelectContent>
                    {platforms.map(pl => <SelectItem key={pl.id} value={pl.id}>{pl.icon} {pl.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Danh mục</Label>
                <Select value={form.category_id} onValueChange={v => setForm({ ...form, category_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Chọn danh mục" /></SelectTrigger>
                  <SelectContent>
                    {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* AI Generate Button */}
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="p-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <Sparkles className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Tạo nội dung bằng AI</p>
                      <p className="text-xs text-muted-foreground">AI sẽ tạo Hero, Meta SEO và nội dung chi tiết tự động</p>
                    </div>
                  </div>
                  <Button onClick={generateWithAI} disabled={aiGenerating || !form.title} className="gap-2 shrink-0">
                    {aiGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                    {aiGenerating ? "Đang tạo..." : "Tạo bằng AI"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <div className="space-y-2">
              <Label>Hero Title</Label>
              <Input value={form.hero_title} onChange={e => setForm({ ...form, hero_title: e.target.value })} placeholder="Tăng Like Facebook nhanh chóng, an toàn" />
            </div>
            <div className="space-y-2">
              <Label>Hero Description</Label>
              <Textarea value={form.hero_description} onChange={e => setForm({ ...form, hero_description: e.target.value })} placeholder="Mô tả ngắn..." rows={2} />
            </div>
            <div className="space-y-2">
              <Label>Nội dung chi tiết</Label>
              <RichTextEditor value={form.content} onChange={v => setForm({ ...form, content: v })} minHeight="200px" showPreview={false} />
            </div>
            <div className="space-y-2">
              <Label>Featured Image URL</Label>
              <Input value={form.featured_image} onChange={e => setForm({ ...form, featured_image: e.target.value })} placeholder="https://..." />
            </div>

            <Card>
              <CardHeader className="py-3"><CardTitle className="text-sm">SEO Settings</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-2">
                  <Label>Meta Title</Label>
                  <Input value={form.meta_title} onChange={e => setForm({ ...form, meta_title: e.target.value })} placeholder="Title cho Google (< 60 ký tự)" maxLength={60} />
                </div>
                <div className="space-y-2">
                  <Label>Meta Description</Label>
                  <Textarea value={form.meta_description} onChange={e => setForm({ ...form, meta_description: e.target.value })} placeholder="Mô tả cho Google (< 160 ký tự)" rows={2} maxLength={160} />
                </div>
              </CardContent>
            </Card>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <Switch checked={form.is_active} onCheckedChange={v => setForm({ ...form, is_active: v })} />
                <Label>Kích hoạt</Label>
              </div>
              <div className="space-y-2">
                <Label>Thứ tự</Label>
                <Input type="number" value={form.sort_order} onChange={e => setForm({ ...form, sort_order: e.target.value })} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialog(false)}>Hủy</Button>
            <Button onClick={save} disabled={!form.title}>Lưu</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

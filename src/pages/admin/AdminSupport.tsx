import { useState, useEffect } from "react";
import AdminLayout from "@/components/AdminLayout";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import SweetAlert from "@/components/SweetAlert";
import {
  Megaphone, HelpCircle, Video, Plus, Pencil, Trash2, ExternalLink,
  Image, Link2, Search, GripVertical, Eye, EyeOff, MessageCircleQuestion,
  PlayCircle, Globe, ArrowUpDown, Sparkles
} from "lucide-react";
import AiSupportConfigTab from "@/components/admin/AiSupportConfigTab";
import { format } from "date-fns";

const IMAGE_HELPER_URL = "https://postimages.org/";

const ImageHelperLink = () => (
  <a href={IMAGE_HELPER_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs bg-accent/50 hover:bg-accent text-accent-foreground px-3 py-1.5 rounded-md transition-colors">
    <Image className="h-3.5 w-3.5" />
    Website hỗ trợ get link ảnh: <span className="font-semibold text-primary underline">Tại Đây</span>
  </a>
);

// Types
interface ContactLink {
  id: string;
  icon_url: string;
  title: string;
  url: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

interface FAQ {
  id: string;
  question: string;
  answer: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

interface SupportVideo {
  id: string;
  title: string;
  video_url: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
}

export default function AdminSupport() {
  const [activeTab, setActiveTab] = useState("contacts");
  const [searchTerm, setSearchTerm] = useState("");
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });
  const showAlert = (type: "success" | "error" | "warning", title: string, description: string) => setSweetAlert({ open: true, type, title, description });

  // Contact Links state
  const [contacts, setContacts] = useState<ContactLink[]>([]);
  const [contactDialog, setContactDialog] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactLink | null>(null);
  const [contactForm, setContactForm] = useState({ icon_url: "", title: "", url: "", sort_order: 0 });

  // FAQ state
  const [faqs, setFaqs] = useState<FAQ[]>([]);
  const [faqDialog, setFaqDialog] = useState(false);
  const [editingFaq, setEditingFaq] = useState<FAQ | null>(null);
  const [faqForm, setFaqForm] = useState({ question: "", answer: "", sort_order: 0 });

  // Video state
  const [videos, setVideos] = useState<SupportVideo[]>([]);
  const [videoDialog, setVideoDialog] = useState(false);
  const [editingVideo, setEditingVideo] = useState<SupportVideo | null>(null);
  const [videoForm, setVideoForm] = useState({ title: "", video_url: "", description: "", sort_order: 0 });

  const [loading, setLoading] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState<{ type: string; id: string } | null>(null);

  // Fetch data
  const fetchContacts = async () => {
    const { data } = await supabase.from("contact_links").select("*").order("sort_order", { ascending: true });
    if (data) setContacts(data);
  };

  const fetchFaqs = async () => {
    const { data } = await supabase.from("faqs").select("*").order("sort_order", { ascending: true });
    if (data) setFaqs(data);
  };

  const fetchVideos = async () => {
    const { data } = await supabase.from("support_videos").select("*").order("sort_order", { ascending: true });
    if (data) setVideos(data);
  };

  useEffect(() => {
    fetchContacts();
    fetchFaqs();
    fetchVideos();
  }, []);

  // Contact CRUD
  const openContactDialog = (contact?: ContactLink) => {
    if (contact) {
      setEditingContact(contact);
      setContactForm({ icon_url: contact.icon_url, title: contact.title, url: contact.url, sort_order: contact.sort_order });
    } else {
      setEditingContact(null);
      setContactForm({ icon_url: "", title: "", url: "", sort_order: contacts.length });
    }
    setContactDialog(true);
  };

  const saveContact = async () => {
    if (!contactForm.title.trim()) {
      showAlert("warning", "Lỗi", "Vui lòng nhập tiêu đề");
      return;
    }
    setLoading(true);
    try {
      if (editingContact) {
        const { error } = await supabase.from("contact_links").update(contactForm).eq("id", editingContact.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("contact_links").insert(contactForm);
        if (error) throw error;
      }
      showAlert("success", editingContact ? "Đã cập nhật" : "Đã thêm mới", editingContact ? "Thông tin liên hệ đã cập nhật" : "Liên hệ mới đã được thêm");
      setContactDialog(false);
      fetchContacts();
    } catch (e: any) {
      showAlert("error", "Lỗi", e.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleContactActive = async (id: string, is_active: boolean) => {
    await supabase.from("contact_links").update({ is_active }).eq("id", id);
    fetchContacts();
  };

  // FAQ CRUD
  const openFaqDialog = (faq?: FAQ) => {
    if (faq) {
      setEditingFaq(faq);
      setFaqForm({ question: faq.question, answer: faq.answer, sort_order: faq.sort_order });
    } else {
      setEditingFaq(null);
      setFaqForm({ question: "", answer: "", sort_order: faqs.length });
    }
    setFaqDialog(true);
  };

  const saveFaq = async () => {
    if (!faqForm.question.trim()) {
      showAlert("warning", "Lỗi", "Vui lòng nhập câu hỏi");
      return;
    }
    setLoading(true);
    try {
      if (editingFaq) {
        const { error } = await supabase.from("faqs").update(faqForm).eq("id", editingFaq.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("faqs").insert(faqForm);
        if (error) throw error;
      }
      showAlert("success", editingFaq ? "Đã cập nhật" : "Đã thêm mới", editingFaq ? "Câu hỏi đã cập nhật" : "Câu hỏi mới đã được thêm");
      setFaqDialog(false);
      fetchFaqs();
    } catch (e: any) {
      showAlert("error", "Lỗi", e.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleFaqActive = async (id: string, is_active: boolean) => {
    await supabase.from("faqs").update({ is_active }).eq("id", id);
    fetchFaqs();
  };

  // Video CRUD
  const openVideoDialog = (video?: SupportVideo) => {
    if (video) {
      setEditingVideo(video);
      setVideoForm({ title: video.title, video_url: video.video_url, description: video.description, sort_order: video.sort_order });
    } else {
      setEditingVideo(null);
      setVideoForm({ title: "", video_url: "", description: "", sort_order: videos.length });
    }
    setVideoDialog(true);
  };

  const saveVideo = async () => {
    if (!videoForm.title.trim()) {
      showAlert("warning", "Lỗi", "Vui lòng nhập tiêu đề");
      return;
    }
    setLoading(true);
    try {
      if (editingVideo) {
        const { error } = await supabase.from("support_videos").update(videoForm).eq("id", editingVideo.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("support_videos").insert(videoForm);
        if (error) throw error;
      }
      showAlert("success", editingVideo ? "Đã cập nhật" : "Đã thêm mới", editingVideo ? "Video đã cập nhật" : "Video mới đã được thêm");
      setVideoDialog(false);
      fetchVideos();
    } catch (e: any) {
      showAlert("error", "Lỗi", e.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleVideoActive = async (id: string, is_active: boolean) => {
    await supabase.from("support_videos").update({ is_active }).eq("id", id);
    fetchVideos();
  };

  // Delete handler
  const handleDelete = async () => {
    if (!deleteDialog) return;
    setLoading(true);
    try {
      const table = deleteDialog.type === "contact" ? "contact_links" : deleteDialog.type === "faq" ? "faqs" : "support_videos";
      const { error } = await supabase.from(table).delete().eq("id", deleteDialog.id);
      if (error) throw error;
      showAlert("success", "Đã xóa", "Mục đã được xóa thành công");
      if (deleteDialog.type === "contact") fetchContacts();
      else if (deleteDialog.type === "faq") fetchFaqs();
      else fetchVideos();
    } catch (e: any) {
      showAlert("error", "Lỗi", e.message);
    } finally {
      setLoading(false);
      setDeleteDialog(null);
    }
  };

  // Filter
  const filteredContacts = contacts.filter(c =>
    c.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.url.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const filteredFaqs = faqs.filter(f =>
    f.question.toLowerCase().includes(searchTerm.toLowerCase()) ||
    f.answer.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const filteredVideos = videos.filter(v =>
    v.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    v.description.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <AdminLayout>
      <SweetAlert open={sweetAlert.open} type={sweetAlert.type} title={sweetAlert.title} description={sweetAlert.description} onClose={() => setSweetAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-4 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Liên hệ & Hỗ trợ</h1>
            <p className="text-sm text-muted-foreground">Quản lý thông tin liên hệ, câu hỏi thường gặp và video hướng dẫn</p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-3 gap-3">
          <Card className="border-primary/20">
            <CardContent className="p-3 sm:p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Link2 className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Liên hệ</p>
                <p className="text-lg font-bold">{contacts.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-accent/20">
            <CardContent className="p-3 sm:p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-accent/10 flex items-center justify-center shrink-0">
                <MessageCircleQuestion className="h-5 w-5 text-accent-foreground" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">FAQ</p>
                <p className="text-lg font-bold">{faqs.length}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="border-destructive/20">
            <CardContent className="p-3 sm:p-4 flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-destructive/10 flex items-center justify-center shrink-0">
                <PlayCircle className="h-5 w-5 text-destructive" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Video</p>
                <p className="text-lg font-bold">{videos.length}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <TabsList className="w-full sm:w-auto">
              <TabsTrigger value="contacts" className="gap-1.5 text-xs sm:text-sm">
                <Megaphone className="h-3.5 w-3.5" />
                Liên hệ & Hỗ trợ
              </TabsTrigger>
              <TabsTrigger value="faqs" className="gap-1.5 text-xs sm:text-sm">
                <HelpCircle className="h-3.5 w-3.5" />
                Câu hỏi thường gặp
              </TabsTrigger>
              <TabsTrigger value="videos" className="gap-1.5 text-xs sm:text-sm">
                <Video className="h-3.5 w-3.5" />
                Video hỗ trợ
              </TabsTrigger>
              <TabsTrigger value="ai_config" className="gap-1.5 text-xs sm:text-sm">
                <Sparkles className="h-3.5 w-3.5" />
                AI Chatbot
              </TabsTrigger>
            </TabsList>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Tìm kiếm..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 h-9 w-full sm:w-60"
              />
            </div>
          </div>

          {/* === CONTACTS TAB === */}
          <TabsContent value="contacts" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Megaphone className="h-4 w-4 text-primary" />
                      Danh sách thông tin liên hệ
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Thêm các kênh liên hệ hỗ trợ (Zalo, Facebook, Telegram, v.v.)
                    </CardDescription>
                  </div>
                  <Button size="sm" onClick={() => openContactDialog()} className="gap-1.5">
                    <Plus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Thêm liên hệ</span>
                    <span className="sm:hidden">Thêm</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {filteredContacts.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <Link2 className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">Chưa có thông tin liên hệ nào</p>
                    <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={() => openContactDialog()}>
                      <Plus className="h-3.5 w-3.5" /> Thêm liên hệ đầu tiên
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10">#</TableHead>
                          <TableHead className="w-16">Icon</TableHead>
                          <TableHead>Tiêu đề</TableHead>
                          <TableHead className="hidden sm:table-cell">Đường dẫn</TableHead>
                          <TableHead className="w-20">Thứ tự</TableHead>
                          <TableHead className="w-20">Trạng thái</TableHead>
                          <TableHead className="hidden md:table-cell">Thời gian</TableHead>
                          <TableHead className="w-24 text-right">Hành động</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredContacts.map((c, i) => (
                          <TableRow key={c.id}>
                            <TableCell className="font-mono text-xs text-muted-foreground">{i + 1}</TableCell>
                            <TableCell>
                              {c.icon_url ? (
                                <img src={c.icon_url} alt="" className="w-8 h-8 rounded-lg object-contain bg-muted" />
                              ) : (
                                <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center">
                                  <Globe className="h-4 w-4 text-muted-foreground" />
                                </div>
                              )}
                            </TableCell>
                            <TableCell className="font-medium text-sm">{c.title}</TableCell>
                            <TableCell className="hidden sm:table-cell">
                              <a href={c.url} target="_blank" rel="noopener noreferrer" className="text-xs text-primary hover:underline flex items-center gap-1 max-w-[200px] truncate">
                                {c.url}
                                <ExternalLink className="h-3 w-3 shrink-0" />
                              </a>
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={c.sort_order}
                                onChange={async (e) => {
                                  await supabase.from("contact_links").update({ sort_order: parseInt(e.target.value) || 0 }).eq("id", c.id);
                                  fetchContacts();
                                }}
                                className="h-7 w-14 text-xs text-center"
                              />
                            </TableCell>
                            <TableCell>
                              <Switch checked={c.is_active} onCheckedChange={(v) => toggleContactActive(c.id, v)} />
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <Badge variant="secondary" className="text-[10px]">
                                {format(new Date(c.created_at), "HH:mm dd/MM/yy")}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openContactDialog(c)}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteDialog({ type: "contact", id: c.id })}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* === FAQ TAB === */}
          <TabsContent value="faqs" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <HelpCircle className="h-4 w-4 text-primary" />
                      Danh sách câu hỏi thường gặp
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Quản lý FAQ hiển thị cho người dùng
                    </CardDescription>
                  </div>
                  <Button size="sm" onClick={() => openFaqDialog()} className="gap-1.5">
                    <Plus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Thêm câu hỏi</span>
                    <span className="sm:hidden">Thêm</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {filteredFaqs.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <MessageCircleQuestion className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">Chưa có câu hỏi nào</p>
                    <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={() => openFaqDialog()}>
                      <Plus className="h-3.5 w-3.5" /> Thêm câu hỏi đầu tiên
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-10">#</TableHead>
                          <TableHead>Câu hỏi</TableHead>
                          <TableHead className="hidden sm:table-cell">Trả lời</TableHead>
                          <TableHead className="w-20">Thứ tự</TableHead>
                          <TableHead className="w-20">Trạng thái</TableHead>
                          <TableHead className="hidden md:table-cell">Thời gian</TableHead>
                          <TableHead className="w-24 text-right">Hành động</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredFaqs.map((f, i) => (
                          <TableRow key={f.id}>
                            <TableCell className="font-mono text-xs text-muted-foreground">{i + 1}</TableCell>
                            <TableCell className="font-medium text-sm max-w-[200px]">
                              <p className="line-clamp-2">{f.question}</p>
                            </TableCell>
                            <TableCell className="hidden sm:table-cell max-w-[300px]">
                              <p className="text-xs text-muted-foreground line-clamp-2">{f.answer}</p>
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                value={f.sort_order}
                                onChange={async (e) => {
                                  await supabase.from("faqs").update({ sort_order: parseInt(e.target.value) || 0 }).eq("id", f.id);
                                  fetchFaqs();
                                }}
                                className="h-7 w-14 text-xs text-center"
                              />
                            </TableCell>
                            <TableCell>
                              <Switch checked={f.is_active} onCheckedChange={(v) => toggleFaqActive(f.id, v)} />
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <Badge variant="secondary" className="text-[10px]">
                                {format(new Date(f.created_at), "HH:mm dd/MM/yy")}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex items-center justify-end gap-1">
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openFaqDialog(f)}>
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => setDeleteDialog({ type: "faq", id: f.id })}>
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* === VIDEO TAB === */}
          <TabsContent value="videos" className="space-y-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Video className="h-4 w-4 text-primary" />
                      Danh sách video hướng dẫn
                    </CardTitle>
                    <CardDescription className="text-xs mt-1">
                      Quản lý video hướng dẫn sử dụng dịch vụ
                    </CardDescription>
                  </div>
                  <Button size="sm" onClick={() => openVideoDialog()} className="gap-1.5">
                    <Plus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Thêm video</span>
                    <span className="sm:hidden">Thêm</span>
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {filteredVideos.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <PlayCircle className="h-10 w-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm">Chưa có video nào</p>
                    <Button variant="outline" size="sm" className="mt-3 gap-1.5" onClick={() => openVideoDialog()}>
                      <Plus className="h-3.5 w-3.5" /> Thêm video đầu tiên
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredVideos.map((v, i) => (
                      <Card key={v.id} className="overflow-hidden group">
                        <div className="relative aspect-video bg-muted flex items-center justify-center">
                          {v.video_url ? (
                            <iframe
                              src={v.video_url.replace("watch?v=", "embed/")}
                              className="w-full h-full"
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope"
                              allowFullScreen
                            />
                          ) : (
                            <PlayCircle className="h-10 w-10 text-muted-foreground/30" />
                          )}
                          <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button variant="secondary" size="icon" className="h-7 w-7" onClick={() => openVideoDialog(v)}>
                              <Pencil className="h-3 w-3" />
                            </Button>
                            <Button variant="destructive" size="icon" className="h-7 w-7" onClick={() => setDeleteDialog({ type: "video", id: v.id })}>
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                          {!v.is_active && (
                            <Badge variant="destructive" className="absolute top-2 left-2 text-[10px]">
                              <EyeOff className="h-3 w-3 mr-1" /> Ẩn
                            </Badge>
                          )}
                        </div>
                        <CardContent className="p-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold truncate">{v.title}</p>
                              {v.description && (
                                <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{v.description}</p>
                              )}
                            </div>
                            <Switch checked={v.is_active} onCheckedChange={(val) => toggleVideoActive(v.id, val)} />
                          </div>
                          <div className="flex items-center justify-between mt-2">
                            <Badge variant="outline" className="text-[10px]">
                              Thứ tự: {v.sort_order}
                            </Badge>
                            <span className="text-[10px] text-muted-foreground">
                              {format(new Date(v.created_at), "dd/MM/yy")}
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* === AI CONFIG TAB === */}
          <TabsContent value="ai_config" className="space-y-4">
            <AiSupportConfigTab />
          </TabsContent>
        </Tabs>
      </div>

      {/* === CONTACT DIALOG === */}
      <Dialog open={contactDialog} onOpenChange={setContactDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-primary" />
              {editingContact ? "Sửa thông tin liên hệ" : "Thêm thông tin liên hệ"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Link Icon (Link ảnh logo có thể search trên google)</Label>
              <Input
                value={contactForm.icon_url}
                onChange={(e) => setContactForm({ ...contactForm, icon_url: e.target.value })}
                placeholder="https://example.com/icon.png"
              />
              {contactForm.icon_url && (
                <div className="flex items-center gap-2 p-2 bg-muted rounded-lg">
                  <img src={contactForm.icon_url} alt="preview" className="w-8 h-8 rounded object-contain" />
                  <span className="text-xs text-muted-foreground">Xem trước icon</span>
                </div>
              )}
              <ImageHelperLink />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Tiêu đề (vd: Fanpage Support)</Label>
              <Input
                value={contactForm.title}
                onChange={(e) => setContactForm({ ...contactForm, title: e.target.value })}
                placeholder="Nhập tiêu đề..."
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Đường dẫn (vd: link fb admin hoặc link cần tới)</Label>
              <Input
                value={contactForm.url}
                onChange={(e) => setContactForm({ ...contactForm, url: e.target.value })}
                placeholder="https://zalo.me/0123456789"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Thứ tự hiển thị</Label>
              <Input
                type="number"
                value={contactForm.sort_order}
                onChange={(e) => setContactForm({ ...contactForm, sort_order: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setContactDialog(false)}>Hủy</Button>
            <Button onClick={saveContact} disabled={loading}>
              {loading ? "Đang lưu..." : "Hoàn tất"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* === FAQ DIALOG === */}
      <Dialog open={faqDialog} onOpenChange={setFaqDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <HelpCircle className="h-4 w-4 text-primary" />
              {editingFaq ? "Sửa câu hỏi" : "Thêm câu hỏi mới"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Câu hỏi</Label>
              <Input
                value={faqForm.question}
                onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
                placeholder="Nhập câu hỏi..."
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Trả lời</Label>
              <Textarea
                value={faqForm.answer}
                onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
                placeholder="Nhập câu trả lời..."
                rows={5}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Thứ tự hiển thị</Label>
              <Input
                type="number"
                value={faqForm.sort_order}
                onChange={(e) => setFaqForm({ ...faqForm, sort_order: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setFaqDialog(false)}>Hủy</Button>
            <Button onClick={saveFaq} disabled={loading}>
              {loading ? "Đang lưu..." : "Hoàn tất"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* === VIDEO DIALOG === */}
      <Dialog open={videoDialog} onOpenChange={setVideoDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Video className="h-4 w-4 text-primary" />
              {editingVideo ? "Sửa video" : "Thêm video mới"}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Tiêu đề video</Label>
              <Input
                value={videoForm.title}
                onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
                placeholder="Hướng dẫn sử dụng..."
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Link video (YouTube hoặc embed)</Label>
              <Input
                value={videoForm.video_url}
                onChange={(e) => setVideoForm({ ...videoForm, video_url: e.target.value })}
                placeholder="https://www.youtube.com/watch?v=..."
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Mô tả</Label>
              <Textarea
                value={videoForm.description}
                onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })}
                placeholder="Mô tả ngắn..."
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Thứ tự hiển thị</Label>
              <Input
                type="number"
                value={videoForm.sort_order}
                onChange={(e) => setVideoForm({ ...videoForm, sort_order: parseInt(e.target.value) || 0 })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setVideoDialog(false)}>Hủy</Button>
            <Button onClick={saveVideo} disabled={loading}>
              {loading ? "Đang lưu..." : "Hoàn tất"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* === DELETE CONFIRM === */}
      <Dialog open={!!deleteDialog} onOpenChange={() => setDeleteDialog(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-destructive">Xác nhận xóa</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Bạn có chắc chắn muốn xóa mục này? Hành động này không thể hoàn tác.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteDialog(null)}>Hủy</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={loading}>
              {loading ? "Đang xóa..." : "Xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

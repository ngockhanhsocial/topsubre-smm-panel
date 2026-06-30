import { useEffect, useState } from "react";
import { safeHtml } from "@/lib/sanitize";
import { supabase } from "@/integrations/supabase/client";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import {
  Bell, Send, Users, User, Megaphone, CheckCircle, Clock,
  AlertTriangle, Info, Globe, MessageSquare, UserPlus, Edit,
  Trash2, Save, Image, Pin, Eye, EyeOff, ExternalLink
} from "lucide-react";
import RichTextEditor from "@/components/RichTextEditor";
import SweetAlert from "@/components/SweetAlert";
import { cn } from "@/lib/utils";

type NotifTab = "web" | "user" | "telegram" | "new_user" | "push";

const tabItems: { id: NotifTab; label: string; icon: typeof Globe; description: string }[] = [
  { id: "web", label: "Thông báo Web", icon: Globe, description: "Popup thông báo trang chủ" },
  { id: "user", label: "Thông báo người dùng", icon: Users, description: "Gửi đến user cụ thể" },
  { id: "telegram", label: "Thông báo Telegram", icon: Send, description: "Broadcast qua Telegram" },
  { id: "push", label: "Push Notification", icon: Bell, description: "Quản lý thông báo đẩy" },
  { id: "new_user", label: "Thông báo người dùng mới", icon: UserPlus, description: "Chào mừng user mới" },
];

const typeConfig: Record<string, { label: string; icon: typeof Info; color: string }> = {
  info: { label: "Thông báo (Có hiện nổi bật)", icon: Info, color: "text-blue-500" },
  success: { label: "Thành công", icon: CheckCircle, color: "text-green-500" },
  warning: { label: "Cảnh báo", icon: AlertTriangle, color: "text-yellow-500" },
  error: { label: "Lỗi", icon: AlertTriangle, color: "text-destructive" },
};

export default function AdminNotifications() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<NotifTab>("web");
  const [alert, setAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({
    open: false, type: "success", title: "", description: ""
  });

  // === WEB ANNOUNCEMENTS ===
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [webLoading, setWebLoading] = useState(true);
  const [webContent, setWebContent] = useState("");
  const [webImageUrl, setWebImageUrl] = useState("");
  const [webIsPinned, setWebIsPinned] = useState(false);
  const [webIsVisible, setWebIsVisible] = useState(true);
  const [webShowPopup, setWebShowPopup] = useState(true);
  const [editingWebId, setEditingWebId] = useState<string | null>(null);
  const [webSaving, setWebSaving] = useState(false);

  // === USER NOTIFICATIONS ===
  const [mode, setMode] = useState<"all" | "single">("all");
  const [username, setUsername] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [type, setType] = useState("info");
  const [sending, setSending] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState<any[]>([]);
  const [notifLoading, setNotifLoading] = useState(true);

  // === TELEGRAM ===
  const [tgImageUrl, setTgImageUrl] = useState("");
  const [tgMessage, setTgMessage] = useState("");
  const [tgSending, setTgSending] = useState(false);
  const [tgConnectedCount, setTgConnectedCount] = useState(0);
  const [tgAiPrompt, setTgAiPrompt] = useState("");
  const [tgAiStyle, setTgAiStyle] = useState("promotion");
  const [tgAiGenerating, setTgAiGenerating] = useState(false);

  // === NEW USER WELCOME ===
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [welcomeSaving, setWelcomeSaving] = useState(false);

  // === PUSH PREFERENCES ===
  const [pushUsers, setPushUsers] = useState<any[]>([]);
  const [pushLoading, setPushLoading] = useState(false);

  useEffect(() => {
    fetchAnnouncements();
    fetchRecent();
    fetchTelegramCount();
    fetchWelcomeMessage();
    fetchPushUsers();
  }, []);

  // ===== FETCH FUNCTIONS =====
  const fetchAnnouncements = async () => {
    setWebLoading(true);
    const { data } = await supabase.from("web_announcements" as any).select("*").order("created_at", { ascending: false });
    setAnnouncements(data || []);
    setWebLoading(false);
  };

  const fetchRecent = async () => {
    setNotifLoading(true);
    const { data } = await supabase.from("notifications").select("*, profiles!inner(username)").order("created_at", { ascending: false }).limit(50);
    setRecentNotifs(data || []);
    setNotifLoading(false);
  };

  const fetchTelegramCount = async () => {
    const { data } = await supabase.from("profiles").select("id").not("telegram_chat_id", "is", null);
    setTgConnectedCount(data?.length || 0);
  };

  const fetchWelcomeMessage = async () => {
    const { data } = await supabase.from("site_settings").select("value").eq("key", "welcome_message").single();
    if (data) setWelcomeMessage(data.value);
  };

  const fetchPushUsers = async () => {
    setPushLoading(true);
    const { data } = await supabase
      .from("push_preferences")
      .select("*")
      .order("created_at", { ascending: false });
    setPushUsers(data || []);
    setPushLoading(false);
  };

  // ===== WEB ANNOUNCEMENT ACTIONS =====
  const resetWebForm = () => {
    setWebContent("");
    setWebImageUrl("");
    setWebIsPinned(false);
    setWebIsVisible(true);
    setWebShowPopup(true);
    setEditingWebId(null);
  };

  const editAnnouncement = (a: any) => {
    setEditingWebId(a.id);
    setWebContent(a.content || "");
    setWebImageUrl(a.image_url || "");
    setWebIsPinned(a.is_pinned);
    setWebIsVisible(a.is_visible);
    setWebShowPopup(a.show_popup);
  };

  const saveAnnouncement = async () => {
    if (!webContent.trim()) {
      setAlert({ open: true, type: "warning", title: "Thiếu nội dung", description: "Vui lòng nhập nội dung thông báo" });
      return;
    }
    setWebSaving(true);
    const payload = { content: webContent, image_url: webImageUrl, is_pinned: webIsPinned, is_visible: webIsVisible, show_popup: webShowPopup };
    const { error } = editingWebId
      ? await supabase.from("web_announcements" as any).update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editingWebId)
      : await supabase.from("web_announcements" as any).insert(payload);
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
    } else {
      setAlert({ open: true, type: "success", title: editingWebId ? "Đã cập nhật!" : "Đã tạo thông báo!", description: "Thông báo web đã được lưu thành công" });
      resetWebForm();
      fetchAnnouncements();
    }
    setWebSaving(false);
  };

  const deleteAnnouncement = async (id: string) => {
    const { error } = await supabase.from("web_announcements" as any).delete().eq("id", id);
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
    } else {
      setAlert({ open: true, type: "success", title: "Đã xóa!", description: "Thông báo đã được xóa" });
      fetchAnnouncements();
    }
  };

  const toggleAnnouncementField = async (id: string, field: string, value: boolean) => {
    await supabase.from("web_announcements" as any).update({ [field]: value }).eq("id", id);
    fetchAnnouncements();
  };

  // ===== USER NOTIFICATION ACTIONS =====
  const sendNotification = async () => {
    if (!title || !message) return;
    setSending(true);
    try {
      if (mode === "single") {
        const { data: profile, error: pErr } = await supabase.from("profiles").select("user_id").ilike("username", username).single();
        if (pErr || !profile) {
          setAlert({ open: true, type: "error", title: "Lỗi", description: "Không tìm thấy user" });
          setSending(false);
          return;
        }
        await supabase.from("notifications").insert({ user_id: profile.user_id, title, message, type });
        setAlert({ open: true, type: "success", title: "Đã gửi thông báo!", description: `Đến user: ${username}` });
      } else {
        const { data: profiles } = await supabase.from("profiles").select("user_id");
        if (!profiles?.length) {
          setAlert({ open: true, type: "error", title: "Không có user", description: "Chưa có người dùng trong hệ thống" });
          setSending(false);
          return;
        }
        const rows = profiles.map(p => ({ user_id: p.user_id, title, message, type }));
        for (let i = 0; i < rows.length; i += 100) {
          await supabase.from("notifications").insert(rows.slice(i, i + 100));
        }
        setAlert({ open: true, type: "success", title: "Đã gửi thông báo!", description: `Đến ${profiles.length} người dùng` });
      }
      setTitle(""); setMessage(""); setUsername("");
      fetchRecent();
    } catch (e: any) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: e.message });
    }
    setSending(false);
  };

  // ===== AI GENERATE BROADCAST =====
  const generateAiBroadcast = async () => {
    if (!tgAiPrompt.trim()) return;
    setTgAiGenerating(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/telegram-bot`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ action: "ai_generate_broadcast", prompt: tgAiPrompt, style: tgAiStyle }),
        }
      );
      const result = await res.json();
      if (result.ok && result.content) {
        setTgMessage(result.content);
        toast({ title: "✨ AI đã tạo nội dung!", description: "Bạn có thể chỉnh sửa trước khi gửi." });
      } else {
        toast({ title: "Lỗi", description: result.error || "Không thể tạo nội dung", variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Lỗi", description: e.message, variant: "destructive" });
    }
    setTgAiGenerating(false);
  };

  // ===== TELEGRAM BROADCAST =====
  const sendTelegramBroadcast = async () => {
    if (!tgMessage.trim()) return;
    setTgSending(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/telegram-bot`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ action: "send_broadcast", message: tgMessage, title: "Thông báo", image_url: tgImageUrl || undefined }),
        }
      );
      const result = await res.json();
      if (result.ok) {
        setAlert({ open: true, type: "success", title: "Đã gửi broadcast!", description: `Gửi đến ${result.sent || tgConnectedCount} tài khoản Telegram` });
        setTgMessage(""); setTgImageUrl(""); setTgAiPrompt("");
      } else {
        setAlert({ open: true, type: "error", title: "Lỗi", description: result.error || "Không thể gửi" });
      }
    } catch (e: any) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: e.message });
    }
    setTgSending(false);
  };

  // ===== WELCOME MESSAGE =====
  const saveWelcomeMessage = async () => {
    setWelcomeSaving(true);
    const { error } = await supabase.from("site_settings").upsert({ key: "welcome_message", value: welcomeMessage, updated_at: new Date().toISOString() });
    if (error) {
      setAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
    } else {
      setAlert({ open: true, type: "success", title: "Đã lưu!", description: "Thông báo chào mừng đã được cập nhật" });
    }
    setWelcomeSaving(false);
  };

  const formatDate = (d: string) =>
    new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });

  return (
    <AdminLayout>
      <SweetAlert open={alert.open} type={alert.type} title={alert.title} description={alert.description} onClose={() => setAlert(a => ({ ...a, open: false }))} />

      <div className="space-y-4 sm:space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-primary/10"><Bell className="h-5 w-5 text-primary" /></div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Thông báo</h1>
            <p className="text-xs sm:text-sm text-muted-foreground">Quản lý thông báo hệ thống</p>
          </div>
        </div>

        <Card>
          <CardContent className="p-4 sm:p-6">
            {/* Tab Navigation */}
            <div className="space-y-3 mb-6">
              <div className="flex flex-wrap gap-4 border-b pb-3">
                {tabItems.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "flex items-center gap-2 pb-2 text-sm font-medium transition-colors border-b-2 -mb-[13px]",
                      activeTab === tab.id
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <tab.icon className="h-4 w-4" />
                    <span className="hidden sm:inline">{tab.label}</span>
                    <span className="sm:hidden">{tab.label.split(" ").slice(-1)[0]}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* ===== TAB: WEB ANNOUNCEMENTS ===== */}
            {activeTab === "web" && (
              <div className="space-y-6">
                {/* Toggle show popup */}
                <div className="flex items-start gap-4 p-4 rounded-lg border bg-muted/30">
                  <Switch checked={webShowPopup} onCheckedChange={setWebShowPopup} />
                  <div>
                    <p className="font-medium text-sm">Hiển thị popup thông báo mới nhất</p>
                    <p className="text-xs text-muted-foreground mt-0.5">Nếu bạn bật tùy chọn này, khi người dùng truy cập trang chủ thì thông báo mới nhất tại trang này sẽ hiện ra</p>
                  </div>
                </div>

                <Separator />

                {/* Image URL */}
                <div className="space-y-2">
                  <Label className="font-semibold">Link Ảnh (tuỳ chọn)</Label>
                  <Input value={webImageUrl} onChange={(e) => setWebImageUrl(e.target.value)} placeholder="https://example.com/image.jpg" />
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      Website hỗ trợ get link ảnh: <a href="https://postimages.org" target="_blank" rel="noopener noreferrer" className="font-semibold underline">Tại Đây</a>
                    </p>
                  </div>
                </div>

                {/* Pin & Visibility */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className="font-semibold flex items-center gap-1.5"><Pin className="h-3.5 w-3.5" /> Ghim</Label>
                    <Select value={webIsPinned ? "yes" : "no"} onValueChange={(v) => setWebIsPinned(v === "yes")}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="no">Không</SelectItem>
                        <SelectItem value="yes">Có</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="font-semibold flex items-center gap-1.5"><Eye className="h-3.5 w-3.5" /> Hiển thị</Label>
                    <Select value={webIsVisible ? "yes" : "no"} onValueChange={(v) => setWebIsVisible(v === "yes")}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">Có</SelectItem>
                        <SelectItem value="no">Không</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Content editor */}
                <div className="space-y-2">
                  <Label className="font-semibold">Nội dung thông báo</Label>
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                    <p className="text-xs text-primary">
                      ℹ️ Nếu bạn muốn chèn iframe (video youtube...) căn giữa, hãy chọn chế độ "Mã HTML" và bọc nội dung iframe trong thẻ &lt;center&gt;Nội dung ở đây&lt;/center&gt;
                    </p>
                    <p className="text-xs text-primary/70 mt-1">
                      Ví dụ: <code className="text-primary font-mono">&lt;center&gt;&lt;iframe width=".." height=".."&gt;&lt;/iframe&gt;&lt;/center&gt;</code>
                    </p>
                  </div>
                  <RichTextEditor value={webContent} onChange={setWebContent} placeholder="Nhập nội dung thông báo..." minHeight="200px" />
                </div>

                {/* Save button */}
                <Button onClick={saveAnnouncement} disabled={webSaving} className="gap-2">
                  <Save className="h-4 w-4" />
                  {webSaving ? "Đang lưu..." : editingWebId ? "Cập nhật thông báo" : "Hoàn tất"}
                </Button>
                {editingWebId && (
                  <Button variant="outline" onClick={resetWebForm} className="ml-2">Hủy sửa</Button>
                )}

                <Separator />

                {/* Announcements list */}
                <div>
                  <h3 className="text-base font-semibold text-primary mb-3">Danh sách thông báo</h3>
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 mb-4">
                    <p className="text-xs text-primary">Một số thông báo sẽ được tạo tự động như: Nạp tiền, hoàn tiền... Bạn có thể sửa lại thông báo đó trong bảng bên dưới</p>
                  </div>

                  {webLoading ? (
                    <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
                  ) : announcements.length === 0 ? (
                    <div className="py-8 text-center text-muted-foreground">
                      <Globe className="h-8 w-8 mx-auto mb-2 opacity-30" />
                      <p className="text-sm">Chưa có thông báo web nào</p>
                    </div>
                  ) : (
                    <div className="border rounded-lg overflow-hidden">
                      {/* Table header */}
                      <div className="hidden md:grid md:grid-cols-[1fr_80px_80px_140px_100px] gap-2 p-3 bg-muted/50 text-xs font-medium text-muted-foreground border-b">
                        <span>Nội dung</span>
                        <span className="text-center">Hiển thị</span>
                        <span className="text-center">Ghim</span>
                        <span className="text-center">Thời gian</span>
                        <span className="text-center">Hành Động</span>
                      </div>
                      {announcements.map((a: any) => (
                        <div key={a.id} className="grid md:grid-cols-[1fr_80px_80px_140px_100px] gap-2 p-3 border-b last:border-0 hover:bg-accent/30 transition-colors items-center">
                          <div className="min-w-0">
                            {a.image_url && (
                              <img src={a.image_url} alt="" className="h-12 w-auto rounded mb-1.5 object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
                            )}
                            <div className="text-sm line-clamp-3 prose prose-sm max-w-none" dangerouslySetInnerHTML={safeHtml(a.content)} />
                          </div>
                          <div className="flex justify-center">
                            <Switch checked={a.is_visible} onCheckedChange={(v) => toggleAnnouncementField(a.id, "is_visible", v)} />
                          </div>
                          <div className="flex justify-center">
                            <Switch checked={a.is_pinned} onCheckedChange={(v) => toggleAnnouncementField(a.id, "is_pinned", v)} />
                          </div>
                          <div className="text-center">
                            <Badge variant="secondary" className="text-[10px] whitespace-nowrap">
                              {formatDate(a.created_at)}
                            </Badge>
                          </div>
                          <div className="flex items-center justify-center gap-1.5">
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-primary" onClick={() => editAnnouncement(a)}>
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => deleteAnnouncement(a.id)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ===== TAB: USER NOTIFICATIONS ===== */}
            {activeTab === "user" && (
              <div className="space-y-6">
                <div className="space-y-4">
                  {/* Mode selector */}
                  <div className="flex items-center gap-3">
                    <Label className="font-semibold shrink-0">Người nhận</Label>
                    <div className="flex gap-2">
                      <Button size="sm" variant={mode === "all" ? "default" : "outline"} className="gap-1.5" onClick={() => setMode("all")}>
                        <Users className="h-3.5 w-3.5" /> Toàn hệ thống
                      </Button>
                      <Button size="sm" variant={mode === "single" ? "default" : "outline"} className="gap-1.5" onClick={() => setMode("single")}>
                        <User className="h-3.5 w-3.5" /> Chọn tài khoản
                      </Button>
                    </div>
                  </div>

                  {mode === "single" && (
                    <div className="space-y-2">
                      <Label>Username</Label>
                      <Input value={username} onChange={e => setUsername(e.target.value)} placeholder="Nhập username..." />
                    </div>
                  )}

                  {/* Type selector */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Loại thông báo</Label>
                    <Select value={type} onValueChange={setType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.entries(typeConfig).map(([k, v]) => (
                          <SelectItem key={k} value={k}>
                            <span className="flex items-center gap-2"><v.icon className={`h-3.5 w-3.5 ${v.color}`} />{v.label}</span>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Title */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Tiêu đề</Label>
                    <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Tiêu đề thông báo..." />
                  </div>

                  {/* Content */}
                  <div className="space-y-2">
                    <Label className="font-semibold">Nội dung thông báo</Label>
                    <RichTextEditor value={message} onChange={setMessage} placeholder="Nội dung chi tiết..." minHeight="150px" />
                  </div>

                  {mode === "all" && (
                    <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                      <p className="text-xs text-primary">Thời gian tạo thông báo "Toàn hệ thống" sẽ hơi lâu chút vì cần tạo bản ghi cho từng user</p>
                    </div>
                  )}

                  <Button onClick={sendNotification} disabled={sending || !title || !message || (mode === "single" && !username)} className="gap-2">
                    <Megaphone className="h-4 w-4" />
                    {sending ? "Đang gửi..." : "Hoàn tất"}
                  </Button>
                </div>

                <Separator />

                {/* Recent notifications list */}
                <div>
                  <h3 className="text-base font-semibold text-primary mb-3">Danh sách thông báo</h3>
                  <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 mb-4">
                    <p className="text-xs text-primary">Một số thông báo sẽ được tạo tự động như: Nạp tiền, hoàn tiền... Bạn có thể sửa lại thông báo đó trong bảng bên dưới</p>
                  </div>

                  <div className="border rounded-lg overflow-hidden max-h-[500px] overflow-y-auto">
                    {notifLoading ? (
                      <div className="p-3 space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
                    ) : recentNotifs.length === 0 ? (
                      <div className="py-12 text-center text-muted-foreground">
                        <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" /><p>Chưa có thông báo</p>
                      </div>
                    ) : recentNotifs.map(n => {
                      const tc = typeConfig[n.type] || typeConfig.info;
                      return (
                        <div key={n.id} className="p-3 border-b border-border/50 hover:bg-accent/30 transition-colors">
                          <div className="flex items-start gap-2.5">
                            <tc.icon className={`h-4 w-4 mt-0.5 shrink-0 ${tc.color}`} />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-0.5">
                                <span className="font-medium text-sm truncate">{n.title}</span>
                                <Badge variant="outline" className="text-[9px] shrink-0">{(n.profiles as any)?.username}</Badge>
                              </div>
                              <p className="text-xs text-muted-foreground line-clamp-2">{n.message?.replace(/<[^>]*>/g, "")}</p>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="text-[10px] text-muted-foreground">{formatDate(n.created_at)}</span>
                                {n.is_read ? <Badge variant="outline" className="text-[9px]">Đã đọc</Badge> : <Badge variant="secondary" className="text-[9px]">Chưa đọc</Badge>}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* ===== TAB: TELEGRAM BROADCAST ===== */}
            {activeTab === "telegram" && (
              <div className="space-y-6">
                {tgConnectedCount > 0 && (
                  <p className="text-sm text-primary font-medium">Tổng số tài khoản Telegram đã kết nối: {tgConnectedCount}</p>
                )}

                {/* AI Content Generation */}
                <div className="p-4 rounded-xl border-2 border-dashed border-primary/30 bg-primary/5 space-y-3">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">🤖</span>
                    <Label className="font-bold text-primary">AI Tạo nội dung tự động</Label>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                    <div className="md:col-span-3">
                      <Input
                        value={tgAiPrompt}
                        onChange={(e) => setTgAiPrompt(e.target.value)}
                        placeholder="Mô tả ý tưởng broadcast... VD: Giảm giá 50% tất cả dịch vụ Facebook cuối tuần"
                      />
                    </div>
                    <Select value={tgAiStyle} onValueChange={setTgAiStyle}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="promotion">🔥 Khuyến mãi</SelectItem>
                        <SelectItem value="update">📢 Cập nhật</SelectItem>
                        <SelectItem value="event">🎉 Sự kiện</SelectItem>
                        <SelectItem value="notice">⚠️ Thông báo</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={generateAiBroadcast}
                    disabled={tgAiGenerating || !tgAiPrompt.trim()}
                    className="gap-2"
                  >
                    {tgAiGenerating ? (
                      <><Clock className="h-3.5 w-3.5 animate-spin" /> Đang tạo...</>
                    ) : (
                      <>✨ Tạo nội dung bằng AI</>
                    )}
                  </Button>
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label className="font-semibold">Link Ảnh (tuỳ chọn)</Label>
                  <Input value={tgImageUrl} onChange={(e) => setTgImageUrl(e.target.value)} placeholder="https://example.com/image.jpg" />
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30">
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      Website hỗ trợ get link ảnh: <a href="https://postimages.org" target="_blank" rel="noopener noreferrer" className="font-semibold underline">Tại Đây</a>
                      {" "}Lưu ý: Nếu bạn đính kèm ảnh, vui lòng gửi link ảnh cho Bot Telegram trước để tránh bị lỗi khi gửi ảnh tới user telegram
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="font-semibold">Nội dung thông báo</Label>
                  <Textarea value={tgMessage} onChange={(e) => setTgMessage(e.target.value)} placeholder="Nhập nội dung gửi broadcast hoặc để AI tạo..." rows={6} />
                  <p className="text-xs text-muted-foreground">Hỗ trợ HTML: &lt;b&gt;đậm&lt;/b&gt;, &lt;i&gt;nghiêng&lt;/i&gt;, &lt;code&gt;code&lt;/code&gt;</p>
                </div>

                <Button onClick={sendTelegramBroadcast} disabled={tgSending || !tgMessage.trim()} className="gap-2">
                  <Send className="h-4 w-4" />
                  {tgSending ? "Đang gửi..." : "Gửi Broadcast"}
                </Button>
              </div>
            )}

            {/* ===== TAB: PUSH NOTIFICATIONS ===== */}
            {activeTab === "push" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold">Web Push Notification</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">Quản lý cài đặt thông báo đẩy của người dùng</p>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {pushUsers.filter(p => p.enabled).length} / {pushUsers.length} đang bật
                  </Badge>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold text-primary">{pushUsers.length}</p>
                      <p className="text-xs text-muted-foreground">Tổng đăng ký</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold text-emerald-500">{pushUsers.filter(p => p.enabled).length}</p>
                      <p className="text-xs text-muted-foreground">Đang bật</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <p className="text-2xl font-bold text-muted-foreground">{pushUsers.filter(p => !p.enabled).length}</p>
                      <p className="text-xs text-muted-foreground">Đã tắt</p>
                    </CardContent>
                  </Card>
                </div>

                {pushLoading ? (
                  <div className="space-y-2">
                    {[1,2,3].map(i => <Skeleton key={i} className="h-12" />)}
                  </div>
                ) : pushUsers.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Bell className="h-8 w-8 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">Chưa có người dùng nào đăng ký Push Notification</p>
                  </div>
                ) : (
                  <Card>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="text-xs">User ID</TableHead>
                            <TableHead className="text-xs text-center">Push</TableHead>
                            <TableHead className="text-xs text-center">Đơn hàng</TableHead>
                            <TableHead className="text-xs text-center">Nạp tiền</TableHead>
                            <TableHead className="text-xs text-center">Hệ thống</TableHead>
                            <TableHead className="text-xs">Ngày đăng ký</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {pushUsers.map(p => (
                            <TableRow key={p.id}>
                              <TableCell className="text-xs font-mono">{p.user_id.slice(0, 12)}...</TableCell>
                              <TableCell className="text-center">
                                {p.enabled ? <CheckCircle className="h-4 w-4 text-emerald-500 mx-auto" /> : <Eye className="h-4 w-4 text-muted-foreground mx-auto" />}
                              </TableCell>
                              <TableCell className="text-center">
                                {p.notify_order_status ? <CheckCircle className="h-3.5 w-3.5 text-emerald-500 mx-auto" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground mx-auto" />}
                              </TableCell>
                              <TableCell className="text-center">
                                {p.notify_deposit ? <CheckCircle className="h-3.5 w-3.5 text-emerald-500 mx-auto" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground mx-auto" />}
                              </TableCell>
                              <TableCell className="text-center">
                                {p.notify_system ? <CheckCircle className="h-3.5 w-3.5 text-emerald-500 mx-auto" /> : <EyeOff className="h-3.5 w-3.5 text-muted-foreground mx-auto" />}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground">{formatDate(p.created_at)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </Card>
                )}

                <Card className="border-primary/20 bg-primary/5">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <Bell className="h-5 w-5 text-primary mt-0.5" />
                      <div className="space-y-1">
                        <p className="text-sm font-medium">Cách hoạt động</p>
                        <p className="text-xs text-muted-foreground">
                          Push Notification sử dụng Web Notification API kết hợp Supabase Realtime. 
                          Khi đơn hàng thay đổi trạng thái hoặc nạp tiền thành công, 
                          người dùng sẽ nhận thông báo đẩy trực tiếp trên trình duyệt/điện thoại.
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ===== TAB: NEW USER WELCOME ===== */}
            {activeTab === "new_user" && (
              <div className="space-y-6">
                <div className="space-y-2">
                  <Label className="font-semibold">Nội dung thông báo</Label>
                  <Textarea
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    placeholder={`Chào mừng bạn đến với hệ thống! ✨\nCảm ơn bạn đã đăng ký. Chúc bạn có một trải nghiệm thật hiệu quả 💥\n\nNếu có bất kỳ vấn đề thắc mắc câu hỏi nào, vui lòng liên hệ Quản trị viên để được hỗ trợ nhanh chóng 👨‍💻`}
                    rows={8}
                  />
                </div>

                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                  <p className="text-xs text-primary">Khi người dùng đăng ký tài khoản xong, hệ thống sẽ tạo một thông báo popup cho người dùng với nội dung bạn nhập ở trên</p>
                </div>

                <Button onClick={saveWelcomeMessage} disabled={welcomeSaving} className="gap-2">
                  <Save className="h-4 w-4" />
                  {welcomeSaving ? "Đang lưu..." : "Hoàn tất"}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AdminLayout>
  );
}

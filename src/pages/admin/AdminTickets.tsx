import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import AdminLayout from "@/components/AdminLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import SweetAlert from "@/components/SweetAlert";
import { Search, MessageSquare, LifeBuoy, Send } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";

const formatDate = (d: string) => new Date(d).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function AdminTickets() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description: string }>({ open: false, type: "success", title: "", description: "" });
  const showAlert = (type: "success" | "error" | "warning", title: string, description: string) => setSweetAlert({ open: true, type, title, description });
  const [tickets, setTickets] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => { fetchTickets(); }, []);

  const fetchTickets = async () => {
    setLoading(true);
    const { data } = await supabase.from("tickets").select("*").order("updated_at", { ascending: false });
    setTickets(data || []);
    setLoading(false);
  };

  const openTicket = async (ticket: any) => {
    setSelectedTicket(ticket);
    const { data } = await supabase.from("ticket_messages").select("*").eq("ticket_id", ticket.id).order("created_at");
    setMessages(data || []);
  };

  const sendReply = async () => {
    if (!reply.trim() || !selectedTicket || !user) return;
    setSending(true);
    const { error } = await supabase.from("ticket_messages").insert({ ticket_id: selectedTicket.id, user_id: user.id, message: reply.trim(), is_admin: true });
    if (error) { showAlert("error", "Lỗi", error.message); }
    else { setReply(""); openTicket(selectedTicket); }
    setSending(false);
  };

  const updateTicketStatus = async (ticketId: string, status: string) => {
    await supabase.from("tickets").update({ status }).eq("id", ticketId);
    showAlert("success", "Cập nhật ticket", `Ticket đã chuyển sang: ${status}`);
    fetchTickets();
    if (selectedTicket?.id === ticketId) setSelectedTicket({ ...selectedTicket, status });
  };

  const filtered = tickets.filter((t) => t.subject.toLowerCase().includes(search.toLowerCase()) || t.id.includes(search));
  const statusColor = (s: string): "default" | "secondary" | "destructive" => s === "open" ? "default" : s === "closed" ? "secondary" : "destructive";

  return (
    <AdminLayout>
      <SweetAlert open={sweetAlert.open} type={sweetAlert.type} title={sweetAlert.title} description={sweetAlert.description} onClose={() => setSweetAlert(a => ({ ...a, open: false }))} />
      <div className="space-y-4 sm:space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <LifeBuoy className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Quản lý hỗ trợ</h1>
            <p className="text-xs text-muted-foreground">{filtered.length} tickets</p>
          </div>
        </div>

        <div className="relative max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Tìm ticket..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>

        {/* Mobile card view */}
        <div className="space-y-3 md:hidden">
          {loading ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16 rounded-xl" />) :
          filtered.length === 0 ? <p className="text-center text-muted-foreground py-8">Không có ticket</p> :
          filtered.map((t) => (
            <Card key={t.id} className="cursor-pointer hover:border-primary/50" onClick={() => openTicket(t)}>
              <CardContent className="p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-sm truncate">{t.subject}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">#{t.id.slice(0, 8)} · {formatDate(t.updated_at)}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Badge variant={statusColor(t.status)} className="text-[10px]">{t.status}</Badge>
                    <Button variant="ghost" size="sm" className="h-7 text-[10px] px-2" onClick={(e) => { e.stopPropagation(); updateTicketStatus(t.id, t.status === "open" ? "closed" : "open"); }}>
                      {t.status === "open" ? "Đóng" : "Mở"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Desktop table */}
        <Card className="hidden md:block">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>Chủ đề</TableHead>
                    <TableHead>Ưu tiên</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead>Cập nhật</TableHead>
                    <TableHead>Hành động</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>{Array.from({ length: 6 }).map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>)}</TableRow>
                  )) : filtered.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Không có ticket</TableCell></TableRow>
                  ) : filtered.map((t) => (
                    <TableRow key={t.id}>
                      <TableCell className="font-mono text-xs">{t.id.slice(0, 8)}</TableCell>
                      <TableCell className="font-medium max-w-[200px] truncate">{t.subject}</TableCell>
                      <TableCell><Badge variant={t.priority === "high" ? "destructive" : "secondary"}>{t.priority}</Badge></TableCell>
                      <TableCell><Badge variant={statusColor(t.status)}>{t.status}</Badge></TableCell>
                      <TableCell className="text-xs whitespace-nowrap">{formatDate(t.updated_at)}</TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="icon" onClick={() => openTicket(t)}><MessageSquare className="h-4 w-4" /></Button>
                          <Button variant="ghost" size="sm" className="text-xs" onClick={() => updateTicketStatus(t.id, t.status === "open" ? "closed" : "open")}>
                            {t.status === "open" ? "Đóng" : "Mở lại"}
                          </Button>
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

      <Dialog open={!!selectedTicket} onOpenChange={(open) => !open && setSelectedTicket(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2">
              <span className="truncate">{selectedTicket?.subject}</span>
              <Badge variant={statusColor(selectedTicket?.status || "")} className="shrink-0">{selectedTicket?.status}</Badge>
            </DialogTitle>
          </DialogHeader>
          <ScrollArea className="flex-1 max-h-[50vh] pr-4">
            <div className="space-y-3">
              {messages.map((m) => (
                <div key={m.id} className={`p-3 rounded-xl text-sm ${m.is_admin ? "bg-primary/10 ml-8" : "bg-muted mr-8"}`}>
                  <p className="text-xs font-medium mb-1">{m.is_admin ? "Admin" : "Người dùng"} · {formatDate(m.created_at)}</p>
                  <p className="whitespace-pre-wrap break-words">{m.message}</p>
                </div>
              ))}
            </div>
          </ScrollArea>
          {selectedTicket?.status === "open" && (
            <div className="flex gap-2 pt-2 border-t">
              <Textarea placeholder="Trả lời..." value={reply} onChange={(e) => setReply(e.target.value)} className="min-h-[60px] flex-1" />
              <Button onClick={sendReply} disabled={sending || !reply.trim()} className="self-end" size="icon">
                <Send className="h-4 w-4" />
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}

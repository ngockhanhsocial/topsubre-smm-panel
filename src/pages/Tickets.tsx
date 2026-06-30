import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { LifeBuoy, Plus, MessageSquare, ArrowLeft, Send } from "lucide-react";

export default function Tickets() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [reply, setReply] = useState("");

  const { data: tickets } = useQuery({
    queryKey: ["tickets", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("tickets").select("*").order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  const { data: messages } = useQuery({
    queryKey: ["ticket_messages", selectedTicket?.id],
    queryFn: async () => {
      const { data } = await supabase.from("ticket_messages").select("*").eq("ticket_id", selectedTicket.id).order("created_at");
      return data || [];
    },
    enabled: !!selectedTicket,
  });

  const createTicket = useMutation({
    mutationFn: async () => {
      const { data: ticket, error: ticketError } = await supabase
        .from("tickets").insert({ user_id: user!.id, subject }).select().single();
      if (ticketError) throw ticketError;
      const { error: msgError } = await supabase
        .from("ticket_messages").insert({ ticket_id: ticket.id, user_id: user!.id, message });
      if (msgError) throw msgError;
    },
    onSuccess: () => {
      toast({ title: "Tạo ticket thành công!" });
      setSubject(""); setMessage(""); setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["tickets"] });
    },
    onError: (e: any) => toast({ title: "Lỗi", description: e.message, variant: "destructive" }),
  });

  const sendReply = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("ticket_messages").insert({ ticket_id: selectedTicket.id, user_id: user!.id, message: reply });
      if (error) throw error;
    },
    onSuccess: () => {
      setReply("");
      queryClient.invalidateQueries({ queryKey: ["ticket_messages"] });
    },
    onError: (e: any) => toast({ title: "Lỗi", description: e.message, variant: "destructive" }),
  });

  const statusLabel: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
    open: { label: "Đang mở", variant: "default" },
    closed: { label: "Đã đóng", variant: "secondary" },
    resolved: { label: "Đã giải quyết", variant: "outline" },
  };

  // Mobile: show chat view when ticket selected
  const showChat = !!selectedTicket;

  return (
    <DashboardLayout>
      <div className="space-y-4 sm:space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {showChat && (
              <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSelectedTicket(null)}>
                <ArrowLeft className="h-5 w-5" />
              </Button>
            )}
            <div className="h-10 w-10 rounded-xl gradient-primary flex items-center justify-center shadow-lg shadow-primary/25">
              <LifeBuoy className="h-5 w-5 text-primary-foreground" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold">Hỗ trợ</h1>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button size="sm" className="gap-1.5"><Plus className="h-4 w-4" /> <span className="hidden sm:inline">Tạo ticket</span><span className="sm:hidden">Tạo</span></Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Tạo yêu cầu hỗ trợ</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Chủ đề</Label>
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Vấn đề của bạn" maxLength={200} />
                </div>
                <div className="space-y-2">
                  <Label>Nội dung</Label>
                  <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Mô tả chi tiết..." maxLength={2000} rows={5} />
                </div>
                <Button className="w-full" disabled={!subject || !message || createTicket.isPending} onClick={() => createTicket.mutate()}>
                  {createTicket.isPending ? "Đang gửi..." : "Gửi"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <div className="grid lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Ticket list - hidden on mobile when chat is open */}
          <div className={`lg:col-span-1 space-y-2 ${showChat ? "hidden lg:block" : ""}`}>
            {tickets?.length === 0 && (
              <Card>
                <CardContent className="py-12 text-center text-muted-foreground">
                  <LifeBuoy className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Chưa có ticket nào</p>
                  <p className="text-xs mt-1">Tạo ticket mới để được hỗ trợ</p>
                </CardContent>
              </Card>
            )}
            {tickets?.map((t: any) => {
              const st = statusLabel[t.status] || { label: t.status, variant: "secondary" as const };
              return (
                <Card key={t.id} className={`cursor-pointer transition-all hover:border-primary/50 hover:shadow-sm ${selectedTicket?.id === t.id ? "border-primary ring-2 ring-primary/20" : ""}`}
                  onClick={() => setSelectedTicket(t)}>
                  <CardContent className="p-3 sm:p-4">
                    <div className="flex justify-between items-start gap-2">
                      <p className="font-medium text-sm truncate flex-1">{t.subject}</p>
                      <Badge variant={st.variant} className="ml-2 text-[10px] shrink-0">{st.label}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">{new Date(t.created_at).toLocaleDateString("vi-VN")}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Chat - full width on mobile when open */}
          <div className={`lg:col-span-2 ${!showChat ? "hidden lg:block" : ""}`}>
            <Card className="h-[calc(100vh-220px)] sm:h-[500px] flex flex-col">
              <CardHeader className="border-b py-3 px-4">
                <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 sm:h-5 sm:w-5" />
                  <span className="truncate">{selectedTicket ? selectedTicket.subject : "Chọn ticket"}</span>
                </CardTitle>
              </CardHeader>
              <ScrollArea className="flex-1">
                <div className="p-3 sm:p-4 space-y-3">
                  {!selectedTicket && <p className="text-muted-foreground text-sm text-center mt-10">Chọn một ticket để xem nội dung</p>}
                  {messages?.map((m: any) => (
                    <div key={m.id} className={`p-3 rounded-xl text-sm max-w-[85%] ${m.is_admin ? "bg-primary/10 ml-0" : "bg-muted ml-auto"}`}>
                      <p className="text-xs font-medium mb-1">{m.is_admin ? "🛡️ Admin" : "Bạn"}</p>
                      <p className="whitespace-pre-wrap break-words">{m.message}</p>
                      <p className="text-[10px] text-muted-foreground mt-1">{new Date(m.created_at).toLocaleString("vi-VN")}</p>
                    </div>
                  ))}
                </div>
              </ScrollArea>
              {selectedTicket && selectedTicket.status !== "closed" && (
                <div className="border-t p-3 sm:p-4 flex gap-2">
                  <Input value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Nhập tin nhắn..." maxLength={2000}
                    onKeyDown={(e) => { if (e.key === "Enter" && reply) sendReply.mutate(); }} className="flex-1" />
                  <Button size="icon" disabled={!reply || sendReply.isPending} onClick={() => sendReply.mutate()}>
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              )}
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

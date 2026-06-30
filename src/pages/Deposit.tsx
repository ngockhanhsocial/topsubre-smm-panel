import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Wallet, CreditCard, QrCode, Copy, CheckCircle2, ArrowUpRight, ArrowDownRight,
  Clock, Phone, Gift, Landmark, CreditCard as CardIcon, ChevronLeft, ChevronRight,
  Calendar
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";
import SweetAlert from "@/components/SweetAlert";

const formatPrice = (p: number) =>
  new Intl.NumberFormat("vi-VN").format(p);

const statusLabel: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Chờ duyệt", variant: "secondary" },
  completed: { label: "Thành công", variant: "default" },
  rejected: { label: "Từ chối", variant: "destructive" },
};

export default function Deposit() {
  const { user, profile, refreshProfile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedBank, setSelectedBank] = useState<any>(null);
  const [copied, setCopied] = useState("");
  const [txSearch, setTxSearch] = useState("");
  const [paymentTab, setPaymentTab] = useState<"banking" | "card" | "gift">("banking");
  const [pageSize, setPageSize] = useState(10);
  const [currentPage, setCurrentPage] = useState(0);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date(); d.setDate(1);
    return d.toISOString().split("T")[0];
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split("T")[0]);
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "info" | "error" | "warning" | "loading"; title: string; description?: string }>({ open: false, type: "success", title: "" });

  const { data: banks } = useQuery({
    queryKey: ["bank_accounts"],
    queryFn: async () => {
      const { data } = await supabase.from("bank_accounts").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
  });

  const { data: depositSyntax } = useQuery({
    queryKey: ["deposit_syntax"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("value").eq("key", "deposit_syntax").single();
      return data?.value || "NAP {username}";
    },
  });

  const { data: depositSyntaxMode } = useQuery({
    queryKey: ["deposit_syntax_mode"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("value").eq("key", "deposit_syntax_mode").single();
      return data?.value || "classic";
    },
  });

  const [editingDepositContent, setEditingDepositContent] = useState(false);
  const [customDepositInput, setCustomDepositInput] = useState("");
  const [savingDepositContent, setSavingDepositContent] = useState(false);

  const { data: transactions, isLoading } = useQuery({
    queryKey: ["transactions", user?.id],
    queryFn: async () => {
      const { data } = await supabase.from("transactions").select("*").eq("user_id", user!.id).order("created_at", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  // Deposit UI settings from admin
  const { data: depositSettings } = useQuery({
    queryKey: ["deposit-ui-settings"],
    queryFn: async () => {
      const { data } = await supabase.from("site_settings").select("key, value").in("key", [
        "deposit_guide", "deposit_support_text", "deposit_support_link", "deposit_promo_title", "deposit_promo_content"
      ]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 60000,
  });

  const { data: promotions } = useQuery({
    queryKey: ["promotions"],
    queryFn: async () => {
      const { data } = await supabase.from("promotions").select("*").eq("is_active", true).order("sort_order");
      return data || [];
    },
  });

  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel("deposit-transactions")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "transactions", filter: `user_id=eq.${user.id}` }, (payload) => {
        const tx = payload.new as any;
        if (tx.type === "deposit" && tx.status === "completed") {
          const amount = new Intl.NumberFormat("vi-VN").format(Number(tx.amount));
          const balanceAfter = new Intl.NumberFormat("vi-VN").format(Number(tx.balance_after));
          setSweetAlert({
            open: true,
            type: "success",
            title: "Nạp tiền thành công! 🎉",
            description: `+${amount}₫ đã được cộng vào tài khoản\nSố dư hiện tại: ${balanceAfter}₫`
          });
        }
        queryClient.invalidateQueries({ queryKey: ["transactions", user.id] });
        queryClient.invalidateQueries({ queryKey: ["profile"] });
        refreshProfile();
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "transactions", filter: `user_id=eq.${user.id}` }, () => {
        queryClient.invalidateQueries({ queryKey: ["transactions", user.id] });
        queryClient.invalidateQueries({ queryKey: ["profile"] });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [user, queryClient, refreshProfile]);

  // Determine transfer content based on mode
  const classicTransferContent = depositSyntax?.replace("{username}", profile?.username || "") || "";
  const isPerUserMode = depositSyntaxMode === "per_user";
  const transferContent = isPerUserMode && profile?.deposit_content
    ? profile.deposit_content
    : classicTransferContent;
  const activeBank = selectedBank || (banks && banks.length > 0 ? banks[0] : null);

  // Helper to remove diacritics for deposit content
  const removeDiacritics = (str: string) =>
    str.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");

  const saveCustomDepositContent = async () => {
    if (!user || !customDepositInput.trim()) return;
    setSavingDepositContent(true);
    const cleanName = removeDiacritics(customDepositInput.trim().toLowerCase());
    const content = cleanName + " chuyen tien";
    const { error } = await supabase
      .from("profiles")
      .update({ deposit_content: content } as any)
      .eq("user_id", user.id);
    if (error) {
      setSweetAlert({ open: true, type: "error", title: "Lỗi", description: error.message });
    } else {
      setSweetAlert({ open: true, type: "success", title: "Đã lưu nội dung CK!" });
      await refreshProfile();
      setEditingDepositContent(false);
    }
    setSavingDepositContent(false);
  };

  const getQrUrl = (bank: any) => {
    return `https://img.vietqr.io/image/${bank.bank_code}-${bank.account_number}-compact2.png?amount=0&addInfo=${encodeURIComponent(transferContent)}&accountName=${encodeURIComponent(bank.account_name)}`;
  };

  const copyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setSweetAlert({ open: true, type: "success", title: "Đã sao chép!" });
    setTimeout(() => setCopied(""), 2000);
  };

  // Stats
  const totalDeposit = transactions?.filter((t: any) => t.type === "deposit" && t.status === "completed").reduce((s: number, t: any) => s + Number(t.amount), 0) || 0;
  const totalSpent = transactions?.filter((t: any) => t.type === "order" && t.status === "completed").reduce((s: number, t: any) => s + Number(t.amount), 0) || 0;

  // Filtered transactions for table
  const filteredTx = transactions?.filter((tx: any) => {
    if (txSearch && !tx.description?.toLowerCase().includes(txSearch.toLowerCase()) && !tx.transaction_ref?.includes(txSearch)) return false;
    const txDate = tx.created_at?.split("T")[0];
    if (dateFrom && txDate < dateFrom) return false;
    if (dateTo && txDate > dateTo) return false;
    return true;
  }) || [];

  const totalPages = Math.ceil(filteredTx.length / pageSize);
  const paginatedTx = filteredTx.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  const paymentTabs = [
    { key: "banking" as const, label: "Banking", icon: Landmark },
    { key: "card" as const, label: "Thẻ cào", icon: CardIcon },
    { key: "gift" as const, label: "Gift Code", icon: Gift },
  ];

  return (
    <>
    <DashboardLayout>
      <div className="space-y-5 max-w-3xl mx-auto">
        <h1 className="text-lg sm:text-xl font-bold">Thanh Toán</h1>

        {/* Payment Method Tabs */}
        <Card>
          <CardContent className="p-4 sm:p-6">
            <div className="grid grid-cols-3 gap-3 mb-6">
              {paymentTabs.map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setPaymentTab(tab.key)}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                    paymentTab === tab.key
                      ? "border-primary bg-primary/5 shadow-md"
                      : "border-border hover:border-primary/30"
                  }`}
                >
                  <tab.icon className={`h-6 w-6 ${paymentTab === tab.key ? "text-primary" : "text-muted-foreground"}`} />
                  <span className={`text-xs sm:text-sm font-medium ${paymentTab === tab.key ? "text-primary" : "text-muted-foreground"}`}>
                    {tab.label}
                  </span>
                </button>
              ))}
            </div>

            {paymentTab === "banking" && activeBank && (
              <div className="space-y-5">
                {/* Transfer Content - Highlighted */}
                <div className="border-2 border-dashed border-border rounded-xl p-4 text-center space-y-3">
                  <p className="text-sm font-bold uppercase tracking-wide">Nội dung chuyển tiền</p>
                  {isPerUserMode && !profile?.deposit_content ? (
                    <div className="space-y-3">
                      <p className="text-xs text-muted-foreground">Bạn cần tạo nội dung chuyển khoản riêng trước khi nạp tiền</p>
                      <div className="flex flex-col items-center gap-2">
                        <Input
                          placeholder="Nhập họ tên của bạn (VD: Nguyen Van A)"
                          value={customDepositInput}
                          onChange={(e) => setCustomDepositInput(e.target.value)}
                          className="max-w-xs text-center"
                        />
                        {customDepositInput.trim() && (
                          <p className="text-xs text-muted-foreground">
                            Nội dung CK: <span className="font-mono font-bold text-primary">{removeDiacritics(customDepositInput.trim().toLowerCase())} chuyen tien</span>
                          </p>
                        )}
                        <Button size="sm" onClick={saveCustomDepositContent} disabled={savingDepositContent || !customDepositInput.trim()}>
                          {savingDepositContent ? "Đang lưu..." : "Lưu nội dung CK"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-center gap-2">
                        <div className="bg-primary/10 text-primary font-bold text-sm sm:text-base px-6 py-3 rounded-xl flex items-center gap-2">
                          {transferContent}
                          <button onClick={() => copyText(transferContent, "nd")} className="hover:opacity-70 transition-opacity">
                            {copied === "nd" ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                          </button>
                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* Bank Selection Tabs */}
                {banks && banks.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {banks.map((b: any) => (
                      <button
                        key={b.id}
                        onClick={() => setSelectedBank(b)}
                        className={`flex items-center gap-2 px-3 py-2 rounded-lg border-2 shrink-0 transition-all ${
                          activeBank?.id === b.id ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"
                        }`}
                      >
                        <img
                          src={`https://api.vietqr.io/img/${b.bank_code}.png`}
                          alt={b.bank_name}
                          className="h-8 w-auto object-contain"
                          onError={(e) => { e.currentTarget.style.display = "none"; }}
                        />
                      </button>
                    ))}
                  </div>
                )}

                {/* Bank Logo + Info */}
                <div className="flex flex-col items-center gap-4">
                  <img
                    src={`https://api.vietqr.io/img/${activeBank.bank_code}.png`}
                    alt={activeBank.bank_name}
                    className="h-14 sm:h-16 w-auto object-contain"
                    onError={(e) => { e.currentTarget.style.display = "none"; }}
                  />

                  {/* Account Details */}
                  <div className="w-full space-y-2">
                    <InfoRow label="Tên TK" value={activeBank.account_name} />
                    <InfoRow
                      label="Số TK"
                      value={activeBank.account_number}
                      mono
                      copyable
                      copied={copied === "stk"}
                      onCopy={() => copyText(activeBank.account_number, "stk")}
                    />
                    <InfoRow
                      label="Nội Dung"
                      value={transferContent}
                      copyable
                      copied={copied === "nd2"}
                      onCopy={() => copyText(transferContent, "nd2")}
                    />
                  </div>
                </div>

                {/* QR Code */}
                <div className="flex flex-col items-center gap-2 pt-2">
                  <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">VietQR</p>
                  <div className="bg-background rounded-2xl border-2 border-border p-3 shadow-inner">
                    <img
                      src={getQrUrl(activeBank)}
                      alt="VietQR Code"
                      className="w-52 sm:w-64 rounded-xl"
                    />
                  </div>
                </div>
              </div>
            )}

            {paymentTab === "card" && (
              <div className="text-center py-12 text-muted-foreground">
                <CardIcon className="h-12 w-12 mx-auto mb-3 opacity-30" />
                <p className="font-medium">Tính năng đang phát triển</p>
                <p className="text-xs mt-1">Vui lòng sử dụng Banking để nạp tiền</p>
              </div>
            )}

            {paymentTab === "gift" && (
              <GiftCodeSection user={user} refreshProfile={refreshProfile} queryClient={queryClient} />
            )}
          </CardContent>
        </Card>

        {/* Notes Section */}
        <Card>
          <CardContent className="p-4 sm:p-6 space-y-4">
            <h3 className="text-primary font-bold text-sm sm:text-base">Ghi Chú</h3>

            {/* Hướng dẫn nạp tiền */}
            <div className="rounded-xl border-2 border-yellow-400/50 bg-yellow-50 dark:bg-yellow-500/5 p-4 space-y-2">
              <p className="font-bold text-sm sm:text-base flex items-center gap-2">
                💳 Hướng dẫn nạp tiền
              </p>
              <div className="text-xs sm:text-sm text-muted-foreground space-y-1 whitespace-pre-line">
                {depositSettings?.deposit_guide || (
                  <>
                    • Sao chép chính xác nội dung chuyển khoản hoặc quét mã QR trên website.{"\n"}
                    • ⚠️ Chuyển đúng nội dung ghi chú để hệ thống tự động cộng tiền.{"\n"}
                    • Không thay đổi nội dung, tránh cộng nhầm tài khoản.{"\n"}
                    • Số tiền tối thiểu: 2.000đ 💰{"\n"}
                    • Không hỗ trợ hoàn tiền 🚫
                  </>
                )}
              </div>
            </div>

            {/* Hỗ trợ */}
            <div className="rounded-xl border-2 border-purple-400/50 bg-purple-50 dark:bg-purple-500/5 p-4 text-center space-y-2">
              <p className="font-bold text-sm sm:text-base flex items-center justify-center gap-2">
                {depositSettings?.deposit_support_text || "Hỗ trợ lỗi nạp tiền"} <Phone className="h-4 w-4" />
              </p>
              <Link to={depositSettings?.deposit_support_link || "/tickets"}>
                <Button variant="outline" size="sm" className="gap-2">
                  <span className="w-2 h-2 rounded-full bg-purple-500" />
                  Liên hệ QTV
                </Button>
              </Link>
            </div>

            {/* Điều kiện & ưu đãi */}
            {(depositSettings?.deposit_promo_content || (promotions && promotions.length > 0)) && (
              <div className="rounded-xl border-2 border-blue-400/50 bg-blue-50 dark:bg-blue-500/5 p-4 space-y-2">
                <p className="font-bold text-sm sm:text-base flex items-center justify-center gap-2">
                  {depositSettings?.deposit_promo_title || "Điều kiện & ưu đãi"} ✅
                </p>
                {depositSettings?.deposit_promo_content ? (
                  <div className="text-xs sm:text-sm text-muted-foreground whitespace-pre-line">
                    {depositSettings.deposit_promo_content}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {promotions?.map((p: any) => (
                      <p key={p.id} className="text-xs sm:text-sm text-muted-foreground">
                        🏅 <strong>{p.name}</strong>: Nạp từ {formatPrice(p.min_amount)}đ → Thưởng <strong className="text-primary">+{p.bonus_percent}%</strong>
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Stats Chart */}
        <Card>
          <CardContent className="p-4 sm:p-6 space-y-4">
            <h3 className="font-bold text-sm sm:text-base">Thống kê</h3>

            {/* Simple chart area placeholder */}
            <div className="h-40 bg-muted/30 rounded-xl flex items-center justify-center border border-dashed border-border">
              <div className="text-center">
                <div className="flex items-center justify-center gap-6 mb-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-blue-500" />
                    <span className="text-xs text-muted-foreground">Nạp</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-foreground/50" />
                    <span className="text-xs text-muted-foreground">Chi</span>
                  </div>
                </div>
                <p className="text-sm">
                  Tổng nạp: <span className="font-bold text-primary">{formatPrice(totalDeposit)}đ</span>
                </p>
                <p className="text-sm">
                  Tổng chi: <span className="font-bold text-primary">{formatPrice(totalSpent)}đ</span>
                </p>
              </div>
            </div>

            {/* Date filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="h-8 text-xs w-auto" />
              </div>
              <span className="text-xs text-muted-foreground">Đến</span>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="h-8 text-xs w-auto" />
              <Button size="sm" className="h-8 text-xs bg-primary hover:bg-primary/90">Xem</Button>
            </div>
          </CardContent>
        </Card>

        {/* Transaction History - Thanh Toán */}
        <Card>
          <CardContent className="p-4 sm:p-6 space-y-4">
            <h3 className="font-bold text-sm sm:text-base">Thanh Toán</h3>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <div className="flex items-center gap-1.5 text-xs">
                <span>Xem</span>
                <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setCurrentPage(0); }}>
                  <SelectTrigger className="h-7 w-16 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="10">10</SelectItem>
                    <SelectItem value="25">25</SelectItem>
                    <SelectItem value="50">50</SelectItem>
                  </SelectContent>
                </Select>
                <span>mục</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs ml-auto">
                <span>Tìm:</span>
                <Input
                  value={txSearch}
                  onChange={(e) => { setTxSearch(e.target.value); setCurrentPage(0); }}
                  className="h-7 w-32 sm:w-40 text-xs"
                  placeholder=""
                />
              </div>
            </div>

            <div className="overflow-x-auto -mx-4 sm:-mx-6">
              <div className="min-w-[500px] px-4 sm:px-6">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">Số Tiền Đã Nạp</TableHead>
                      <TableHead className="text-xs">Note</TableHead>
                      <TableHead className="text-xs">Hình thức</TableHead>
                      <TableHead className="text-xs">Thời Gian</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <TableRow key={i}>
                          {Array.from({ length: 4 }).map((_, j) => (
                            <TableCell key={j}><Skeleton className="h-4 w-full" /></TableCell>
                          ))}
                        </TableRow>
                      ))
                    ) : paginatedTx.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-8 text-muted-foreground text-sm">
                          Không tìm thấy dòng nào phù hợp
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedTx.map((tx: any) => {
                        const isDeposit = tx.type === "deposit";
                        const isRefund = tx.type === "refund";
                        return (
                          <TableRow key={tx.id}>
                            <TableCell className={`font-semibold text-sm whitespace-nowrap ${isDeposit || isRefund ? "text-green-600" : "text-destructive"}`}>
                              {isDeposit || isRefund ? "+" : "-"}{formatPrice(tx.amount)}đ
                            </TableCell>
                            <TableCell className="text-xs max-w-[120px] truncate">{tx.description || tx.transaction_ref || "-"}</TableCell>
                            <TableCell>
                              <Badge variant="outline" className="text-[10px] whitespace-nowrap">
                                {isDeposit ? "Nạp tiền" : isRefund ? "Hoàn tiền" : "Đặt đơn"}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-xs whitespace-nowrap">
                              {new Date(tx.created_at).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Đang xem {filteredTx.length === 0 ? 0 : currentPage * pageSize + 1} đến {Math.min((currentPage + 1) * pageSize, filteredTx.length)} trong tổng số {filteredTx.length} mục</span>
              <div className="flex gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs px-2"
                  disabled={currentPage === 0}
                  onClick={() => setCurrentPage(currentPage - 1)}
                >
                  Trước
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs px-2"
                  disabled={currentPage >= totalPages - 1}
                  onClick={() => setCurrentPage(currentPage + 1)}
                >
                  Tiếp
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
    <SweetAlert
      open={sweetAlert.open}
      type={sweetAlert.type}
      title={sweetAlert.title}
      description={sweetAlert.description}
      onClose={() => setSweetAlert(s => ({ ...s, open: false }))}
    />
    </>
  );
}

function InfoRow({ label, value, mono, copyable, copied, onCopy }: {
  label: string;
  value: string;
  mono?: boolean;
  copyable?: boolean;
  copied?: boolean;
  onCopy?: () => void;
}) {
  return (
    <div className="flex items-center gap-4 py-1.5">
      <span className="text-xs sm:text-sm text-muted-foreground w-20 shrink-0">{label}</span>
      <div className="flex items-center gap-1.5 flex-1 min-w-0">
        <span className={`text-sm font-medium truncate ${mono ? "font-mono" : ""}`}>{value}</span>
        {copyable && onCopy && (
          <button onClick={onCopy} className="shrink-0 text-primary hover:opacity-70 transition-opacity">
            {copied ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
}

function GiftCodeSection({ user, refreshProfile, queryClient }: { user: any; refreshProfile: () => Promise<void>; queryClient: any }) {
  const [giftCode, setGiftCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  const redeemCode = async () => {
    if (!giftCode.trim() || !user) return;
    setRedeeming(true);
    setResult(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch(
        `https://${import.meta.env.VITE_SUPABASE_PROJECT_ID}.supabase.co/functions/v1/redeem-gift-code`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ code: giftCode.trim() }),
        }
      );
      const data = await res.json();
      if (data.success) {
        setResult({ success: true, message: data.message });
        setGiftCode("");
        await refreshProfile();
        queryClient.invalidateQueries({ queryKey: ["transactions", user.id] });
      } else {
        setResult({ success: false, message: data.error });
      }
    } catch {
      setResult({ success: false, message: "Lỗi kết nối, vui lòng thử lại" });
    }
    setRedeeming(false);
  };

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <CardContent className="p-0">
          {/* Header */}
          <div className="bg-primary/5 border-b border-primary/10 px-4 sm:px-6 py-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Gift className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-semibold text-sm sm:text-base">Nhập mã quà tặng</p>
                <p className="text-xs text-muted-foreground">Nhập mã code bên dưới để nhận ưu đãi</p>
              </div>
            </div>
          </div>

          {/* Input */}
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Gift className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="VD: GIFTCODE2025"
                  value={giftCode}
                  onChange={(e) => setGiftCode(e.target.value.toUpperCase())}
                  className="pl-9 h-11 font-mono tracking-wider text-sm uppercase"
                  onKeyDown={(e) => e.key === "Enter" && redeemCode()}
                />
              </div>
              <Button
                onClick={redeemCode}
                disabled={redeeming || !giftCode.trim()}
                className="h-11 px-6 gap-2"
              >
                {redeeming ? (
                  <>
                    <span className="h-4 w-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
                    Đang xử lý
                  </>
                ) : (
                  "Áp dụng"
                )}
              </Button>
            </div>

            {/* Result */}
            {result && (
              <div className={`flex items-start gap-3 p-3.5 rounded-xl text-sm transition-all animate-in fade-in slide-in-from-top-2 duration-300 ${
                result.success
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20"
                  : "bg-destructive/10 text-destructive border border-destructive/20"
              }`}>
                {result.success ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                ) : (
                  <Clock className="h-5 w-5 shrink-0 mt-0.5" />
                )}
                <span className="leading-relaxed">{result.message}</span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Notes */}
      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardContent className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="h-8 w-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0 mt-0.5">
              <span className="text-base">⚠️</span>
            </div>
            <div>
              <p className="font-semibold text-sm mb-2">Lưu ý quan trọng</p>
              <ul className="text-xs sm:text-sm text-muted-foreground space-y-1.5">
                <li className="flex items-start gap-2">
                  <span className="text-amber-500 mt-0.5">•</span>
                  Mỗi mã quà tặng chỉ được áp dụng <strong>1 lần duy nhất</strong> cho mỗi tài khoản.
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-500 mt-0.5">•</span>
                  Nhập sai quá <strong>10 lần</strong> sẽ bị tạm khóa tính năng trong <strong>24 giờ</strong>.
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-amber-500 mt-0.5">•</span>
                  Mã code không phân biệt chữ hoa / chữ thường.
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

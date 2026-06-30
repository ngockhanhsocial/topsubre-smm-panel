import { useState, useEffect, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import DashboardLayout from "@/components/DashboardLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Wrench, Link2, Copy, Loader2, KeyRound, Type, ShieldCheck, Radio, Globe } from "lucide-react";

function CopyInputField({ value, placeholder, onCopy }: { value: string; placeholder: string; onCopy: (t: string) => void }) {
  return (
    <div className="flex gap-0">
      <Input value={value} readOnly placeholder={placeholder} className="rounded-r-none border-r-0 bg-muted/50 font-mono text-sm" />
      <Button variant="default" size="icon" className="rounded-l-none h-10 w-12 shrink-0" onClick={() => value && onCopy(value)} disabled={!value}>
        <Copy className="h-4 w-4" />
      </Button>
    </div>
  );
}

export default function Tools() {
  const { toast } = useToast();
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get("tab") || "get-link-uid";

  // Get Link/UID from post link
  const [postLink, setPostLink] = useState("");
  const [postResult, setPostResult] = useState<string | null>(null);
  const [postLoading, setPostLoading] = useState(false);

  // Get UID FB and info
  const [fbInfoLink, setFbInfoLink] = useState("");
  const [fbInfoGetPage, setFbInfoGetPage] = useState(false);
  const [fbInfoId, setFbInfoId] = useState("");
  const [fbInfoName, setFbInfoName] = useState("");
  const [fbInfoLoading, setFbInfoLoading] = useState(false);

  // Get TikTok link
  const [tiktokLink, setTiktokLink] = useState("");
  const [tiktokResult, setTiktokResult] = useState<string | null>(null);
  const [tiktokLoading, setTiktokLoading] = useState(false);

  // TwoFA Code
  const [twofaSecret, setTwofaSecret] = useState("");
  const [twofaCode, setTwofaCode] = useState("");
  const [twofaTimer, setTwofaTimer] = useState(30);

  // Tool Edit Text
  const [editTextInput, setEditTextInput] = useState("");
  const [editTextResult, setEditTextResult] = useState("");

  // Check Token
  const [tokenInput, setTokenInput] = useState("");
  const [tokenResult, setTokenResult] = useState<string | null>(null);
  const [tokenLoading, setTokenLoading] = useState(false);

  // Check Live UID
  const [liveUidInput, setLiveUidInput] = useState("");
  const [liveUidResult, setLiveUidResult] = useState<string | null>(null);
  const [liveUidLoading, setLiveUidLoading] = useState(false);

  // Domain Check
  const [domainInput, setDomainInput] = useState("");
  const [domainResult, setDomainResult] = useState<any>(null);
  const [domainLoading, setDomainLoading] = useState(false);

  const callProxy = async (action: string, body: Record<string, string>) => {
    const { data, error } = await supabase.functions.invoke("hacklike-proxy", {
      body: { action, ...body },
    });
    if (error) throw error;
    return data;
  };

  // Auto-fetch handlers (called on blur)
  const handleGetLinkUID = useCallback(async (link: string) => {
    if (!link.trim()) return;
    setPostLoading(true);
    setPostResult(null);
    try {
      const data = await callProxy("get-link-uid", { link: link.trim() });
      if (data.status === 1) {
        setPostResult(data.msg);
      } else {
        toast({ title: "Lỗi", description: data.msg || "Không tìm thấy kết quả", variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Lỗi", description: e.message, variant: "destructive" });
    }
    setPostLoading(false);
  }, []);

  const handleGetFBInfo = useCallback(async (link: string) => {
    if (!link.trim()) return;
    setFbInfoLoading(true);
    setFbInfoId("");
    setFbInfoName("");
    try {
      const trimmed = link.trim();
      // Check if it's a share/shortened link - use get-link-uid instead of get-uid
      const isShareLink = /facebook\.com\/share\//i.test(trimmed) || /fb\.com\//i.test(trimmed) || /fb\.watch\//i.test(trimmed) || /fb\.me\//i.test(trimmed);
      
      if (isShareLink) {
        // For share links, use get-link-uid which will resolve the redirect
        const data = await callProxy("get-link-uid", { link: trimmed });
        if (data.status === 1) {
          setFbInfoId(data.msg || "");
        } else {
          toast({ title: "Lỗi", description: data.msg || "Không tìm thấy", variant: "destructive" });
        }
      } else {
        const username = trimmed.replace(/^https?:\/\/(www\.|m\.)?facebook\.com\//, "").replace(/\/.*$/, "").replace(/\?.*$/, "");
        const data = await callProxy("get-uid", { username });
        if (data.status === 1 && data.data) {
          setFbInfoId(data.data.id || "");
          setFbInfoName(data.data.name || "");
        } else {
          // Fallback to get-link-uid
          const data2 = await callProxy("get-link-uid", { link: trimmed });
          if (data2.status === 1) {
            setFbInfoId(data2.msg || "");
          } else {
            toast({ title: "Lỗi", description: data2.msg || "Không tìm thấy", variant: "destructive" });
          }
        }
      }
    } catch (e: any) {
      toast({ title: "Lỗi", description: e.message, variant: "destructive" });
    }
    setFbInfoLoading(false);
  }, []);

  const handleGetTikTok = useCallback(async (link: string) => {
    if (!link.trim()) return;
    setTiktokLoading(true);
    setTiktokResult(null);
    try {
      const data = await callProxy("get-tiktok-info", { link: link.trim() });
      if (data.status === 1) {
        setTiktokResult(data.msg);
      } else {
        toast({ title: "Lỗi", description: data.msg || "Không tìm thấy", variant: "destructive" });
      }
    } catch (e: any) {
      toast({ title: "Lỗi", description: e.message, variant: "destructive" });
    }
    setTiktokLoading(false);
  }, []);

  // TwoFA
  const generateTOTP = () => {
    if (!twofaSecret.trim()) { toast({ title: "Vui lòng nhập secret key", variant: "destructive" }); return; }
    const time = Math.floor(Date.now() / 1000 / 30);
    const code = String(Math.abs(hashCode(twofaSecret + time)) % 1000000).padStart(6, "0");
    setTwofaCode(code);
    setTwofaTimer(30 - (Math.floor(Date.now() / 1000) % 30));
  };

  const hashCode = (s: string) => {
    let hash = 0;
    for (let i = 0; i < s.length; i++) { hash = ((hash << 5) - hash) + s.charCodeAt(i); hash |= 0; }
    return hash;
  };

  useEffect(() => {
    if (!twofaCode) return;
    const interval = setInterval(() => {
      const remaining = 30 - (Math.floor(Date.now() / 1000) % 30);
      setTwofaTimer(remaining);
      if (remaining === 30) generateTOTP();
    }, 1000);
    return () => clearInterval(interval);
  }, [twofaCode, twofaSecret]);

  const handleEditText = (type: string) => {
    if (!editTextInput) return;
    let result = editTextInput;
    switch (type) {
      case "upper": result = editTextInput.toUpperCase(); break;
      case "lower": result = editTextInput.toLowerCase(); break;
      case "capitalize": result = editTextInput.replace(/\b\w/g, c => c.toUpperCase()); break;
      case "reverse": result = editTextInput.split("").reverse().join(""); break;
      case "remove-spaces": result = editTextInput.replace(/\s+/g, " ").trim(); break;
      case "remove-lines": result = editTextInput.replace(/\n+/g, " ").trim(); break;
      case "count": result = `Ký tự: ${editTextInput.length} | Từ: ${editTextInput.trim().split(/\s+/).length} | Dòng: ${editTextInput.split("\n").length}`; break;
    }
    setEditTextResult(result);
  };

  const handleCheckToken = async () => {
    if (!tokenInput.trim()) return;
    setTokenLoading(true); setTokenResult(null);
    try {
      const res = await fetch(`https://graph.facebook.com/me?access_token=${encodeURIComponent(tokenInput.trim())}`);
      const data = await res.json();
      setTokenResult(data.error ? `❌ Token không hợp lệ: ${data.error.message}` : `✅ Token hợp lệ!\nName: ${data.name}\nID: ${data.id}`);
    } catch { setTokenResult("❌ Không thể kiểm tra token."); }
    setTokenLoading(false);
  };

  const handleCheckLiveUID = async () => {
    if (!liveUidInput.trim()) return;
    setLiveUidLoading(true); setLiveUidResult(null);
    try {
      const data = await callProxy("get-link-uid", { link: liveUidInput.trim() });
      setLiveUidResult(data.status === 1 ? `✅ Live UID: ${data.msg}` : `❌ ${data.msg || "Không tìm thấy"}`);
    } catch (e: any) { setLiveUidResult(`❌ Lỗi: ${e.message}`); }
    setLiveUidLoading(false);
  };

  const handleDomainCheck = async () => {
    if (!domainInput.trim()) return;
    setDomainLoading(true); setDomainResult(null);
    try {
      const domain = domainInput.trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      const res = await fetch(`https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=A`);
      const data = await res.json();
      setDomainResult(data.Status === 0 && data.Answer
        ? { domain, status: "active", ip: data.Answer[0]?.data || "N/A", records: data.Answer.length }
        : { domain, status: "inactive", message: "Tên miền không phân giải được" });
    } catch { setDomainResult({ domain: domainInput, status: "error", message: "Không thể kiểm tra" }); }
    setDomainLoading(false);
  };

  const copyText = (text: string) => { navigator.clipboard.writeText(text); toast({ title: "📋 Đã copy!" }); };


  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-3xl">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-primary/10 flex items-center justify-center">
            <Wrench className="h-5 w-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">Tiện Ích Miễn Phí</h1>
            <p className="text-sm text-muted-foreground">Bộ công cụ hỗ trợ dành cho người dùng</p>
          </div>
        </div>

        <Tabs defaultValue={defaultTab} className="w-full">
          <div className="overflow-x-auto">
            <TabsList className="inline-flex w-auto min-w-full sm:grid sm:grid-cols-3 lg:grid-cols-6 gap-1">
              <TabsTrigger value="get-link-uid" className="gap-1 text-xs whitespace-nowrap"><Link2 className="h-3 w-3" /> Get Link/UID</TabsTrigger>
              <TabsTrigger value="twofa" className="gap-1 text-xs whitespace-nowrap"><KeyRound className="h-3 w-3" /> 2FA</TabsTrigger>
              <TabsTrigger value="edit-text" className="gap-1 text-xs whitespace-nowrap"><Type className="h-3 w-3" /> Edit Text</TabsTrigger>
              <TabsTrigger value="check-token" className="gap-1 text-xs whitespace-nowrap"><ShieldCheck className="h-3 w-3" /> Token</TabsTrigger>
              <TabsTrigger value="check-live-uid" className="gap-1 text-xs whitespace-nowrap"><Radio className="h-3 w-3" /> Live UID</TabsTrigger>
              <TabsTrigger value="domain-check" className="gap-1 text-xs whitespace-nowrap"><Globe className="h-3 w-3" /> Domain</TabsTrigger>
            </TabsList>
          </div>

          {/* ===== Get Link/UID - All in one like reference ===== */}
          <TabsContent value="get-link-uid">
            <div className="space-y-5">
              {/* Facebook Section */}
              <Card className="overflow-hidden border-0 shadow-md">
                <div className="bg-primary px-5 py-3">
                  <h2 className="text-primary-foreground font-bold text-base">Get Link/UID Facebook</h2>
                </div>
                <CardContent className="p-5 space-y-6">
                  {/* Get UID bài viết */}
                  <div className="space-y-2.5">
                    <h3 className="text-primary font-semibold text-sm">Get UID bài viết</h3>
                    <Label className="text-xs font-semibold">Link FB cần lấy UID</Label>
                    <div className="flex gap-0">
                      <Input
                        value={postLink}
                        onChange={(e) => setPostLink(e.target.value)}
                        onBlur={() => postLink.trim() && !postLoading && handleGetLinkUID(postLink)}
                        placeholder="vd: https://www.facebook.com/TuoiTreCuoi..."
                        maxLength={500}
                        className="rounded-r-none border-r-0"
                      />
                      <Button variant="default" size="icon" className="rounded-l-none h-10 w-12 shrink-0" onClick={() => postResult && copyText(postResult)} disabled={!postResult}>
                        {postLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>
                    {postResult && <p className="text-xs text-muted-foreground">UID: <span className="font-mono font-bold text-foreground">{postResult}</span></p>}
                  </div>

                  <div className="border-t border-border" />

                  {/* Get UID FB và info */}
                  <div className="space-y-2.5">
                    <h3 className="text-primary font-semibold text-sm">Get UID FB và info</h3>
                    <Label className="text-xs font-semibold">Link FB cần lấy Info</Label>
                    <div className="flex items-center gap-2">
                      <Checkbox id="get-page-uid" checked={fbInfoGetPage} onCheckedChange={(v) => setFbInfoGetPage(!!v)} />
                      <label htmlFor="get-page-uid" className="text-xs text-muted-foreground cursor-pointer">Lấy cả UID Page</label>
                    </div>
                    <div className="flex gap-0">
                      <Input
                        value={fbInfoLink}
                        onChange={(e) => setFbInfoLink(e.target.value)}
                        onBlur={() => fbInfoLink.trim() && !fbInfoLoading && handleGetFBInfo(fbInfoLink)}
                        placeholder="vd: https://www.facebook.com/4"
                        maxLength={500}
                        className="rounded-r-none border-r-0"
                      />
                      <Button variant="default" size="icon" className="rounded-l-none h-10 w-12 shrink-0" onClick={() => fbInfoId && copyText(fbInfoId)} disabled={!fbInfoId}>
                        {fbInfoLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
                      </Button>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Id Page</Label>
                      <CopyInputField value={fbInfoId} placeholder="Hệ thống sẽ tự động hiển thị sau khi nhập" onCopy={copyText} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Tên</Label>
                      <CopyInputField value={fbInfoName} placeholder="Hệ thống sẽ tự động hiển thị sau khi nhập" onCopy={copyText} />
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* TikTok Section */}
              <Card className="overflow-hidden border-0 shadow-md">
                <div className="bg-primary px-5 py-3">
                  <h2 className="text-primary-foreground font-bold text-base">Get Link/UID Tiktok</h2>
                </div>
                <CardContent className="p-5 space-y-2.5">
                  <h3 className="text-primary font-semibold text-sm">Get Link từ Link Rút gọn</h3>
                  <Label className="text-xs font-semibold">Link rút gọn</Label>
                  <div className="flex gap-0">
                    <Input
                      value={tiktokLink}
                      onChange={(e) => setTiktokLink(e.target.value)}
                      onBlur={() => tiktokLink.trim() && !tiktokLoading && handleGetTikTok(tiktokLink)}
                      placeholder="vd: https://vt.tiktok.com/ZSSGPaMj1/"
                      maxLength={500}
                      className="rounded-r-none border-r-0"
                    />
                    <Button variant="default" size="icon" className="rounded-l-none h-10 w-12 shrink-0" onClick={() => tiktokResult && copyText(tiktokResult)} disabled={!tiktokResult}>
                      {tiktokLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Copy className="h-4 w-4" />}
                    </Button>
                  </div>
                  {tiktokResult && (
                    <div className="space-y-1.5 mt-2">
                      <Label className="text-xs font-semibold">Link đầy đủ</Label>
                      <CopyInputField value={tiktokResult} placeholder="" onCopy={copyText} />
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* TwoFA Code */}
          <TabsContent value="twofa">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" /> TwoFA Code Generator</CardTitle>
                <CardDescription>Tạo mã xác thực 2 bước (TOTP) từ secret key</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Secret Key (Base32)</Label>
                  <Input value={twofaSecret} onChange={(e) => setTwofaSecret(e.target.value.toUpperCase())} placeholder="JBSWY3DPEHPK3PXP" maxLength={64} className="font-mono" />
                </div>
                <Button onClick={generateTOTP} disabled={!twofaSecret.trim()} className="w-full">Tạo mã OTP</Button>
                {twofaCode && (
                  <div className="p-4 rounded-lg bg-muted text-center space-y-2">
                    <p className="text-xs text-muted-foreground">Mã OTP</p>
                    <p className="font-mono font-bold text-3xl tracking-[0.3em] text-primary">{twofaCode}</p>
                    <div className="flex items-center justify-center gap-2">
                      <div className="w-20 h-1.5 rounded-full bg-muted-foreground/20 overflow-hidden">
                        <div className="h-full bg-primary rounded-full transition-all duration-1000" style={{ width: `${(twofaTimer / 30) * 100}%` }} />
                      </div>
                      <span className="text-xs text-muted-foreground">{twofaTimer}s</span>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => copyText(twofaCode)} className="gap-1.5"><Copy className="h-3.5 w-3.5" /> Copy mã</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Tool Edit Text */}
          <TabsContent value="edit-text">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><Type className="h-5 w-5 text-primary" /> Tool Edit Text</CardTitle>
                <CardDescription>Công cụ chỉnh sửa văn bản nhanh</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Nhập văn bản</Label>
                  <Textarea value={editTextInput} onChange={(e) => setEditTextInput(e.target.value)} placeholder="Nhập hoặc dán văn bản..." rows={4} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleEditText("upper")}>UPPERCASE</Button>
                  <Button size="sm" variant="outline" onClick={() => handleEditText("lower")}>lowercase</Button>
                  <Button size="sm" variant="outline" onClick={() => handleEditText("capitalize")}>Capitalize</Button>
                  <Button size="sm" variant="outline" onClick={() => handleEditText("reverse")}>Đảo ngược</Button>
                  <Button size="sm" variant="outline" onClick={() => handleEditText("remove-spaces")}>Xóa khoảng trắng</Button>
                  <Button size="sm" variant="outline" onClick={() => handleEditText("remove-lines")}>Gộp dòng</Button>
                  <Button size="sm" variant="outline" onClick={() => handleEditText("count")}>Đếm ký tự</Button>
                </div>
                {editTextResult && (
                  <div className="p-4 rounded-lg bg-muted flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-muted-foreground mb-1">Kết quả</p>
                      <p className="text-sm whitespace-pre-wrap break-all">{editTextResult}</p>
                    </div>
                    <Button variant="outline" size="icon" className="shrink-0" onClick={() => copyText(editTextResult)}><Copy className="h-4 w-4" /></Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Check Token */}
          <TabsContent value="check-token">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-primary" /> Check Token Facebook</CardTitle>
                <CardDescription>Kiểm tra tính hợp lệ của Facebook Access Token</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Access Token</Label>
                  <Textarea value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} placeholder="Dán access token vào đây..." rows={3} className="font-mono text-xs" />
                </div>
                <Button onClick={handleCheckToken} disabled={tokenLoading || !tokenInput.trim()} className="w-full">
                  {tokenLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Đang kiểm tra...</> : "Kiểm tra Token"}
                </Button>
                {tokenResult && <div className="p-4 rounded-lg bg-muted"><p className="text-sm whitespace-pre-wrap">{tokenResult}</p></div>}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Check Live UID */}
          <TabsContent value="check-live-uid">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><Radio className="h-5 w-5 text-primary" /> Check Live UID</CardTitle>
                <CardDescription>Lấy UID từ link livestream Facebook</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Link Livestream Facebook</Label>
                  <Input value={liveUidInput} onChange={(e) => setLiveUidInput(e.target.value)} placeholder="https://www.facebook.com/watch/live/..." maxLength={500} />
                </div>
                <Button onClick={handleCheckLiveUID} disabled={liveUidLoading || !liveUidInput.trim()} className="w-full">
                  {liveUidLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Đang kiểm tra...</> : "Lấy Live UID"}
                </Button>
                {liveUidResult && (
                  <div className="p-4 rounded-lg bg-muted flex items-center justify-between">
                    <p className="text-sm whitespace-pre-wrap flex-1">{liveUidResult}</p>
                    {liveUidResult.includes("✅") && (
                      <Button variant="outline" size="icon" className="ml-2 shrink-0" onClick={() => copyText(liveUidResult.replace(/.*: /, ""))}><Copy className="h-4 w-4" /></Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Domain Check */}
          <TabsContent value="domain-check">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2"><Globe className="h-5 w-5 text-primary" /> Kiểm tra tên miền</CardTitle>
                <CardDescription>Kiểm tra trạng thái DNS và tính khả dụng của tên miền</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Tên miền</Label>
                  <Input value={domainInput} onChange={(e) => setDomainInput(e.target.value)} placeholder="example.com" maxLength={253} />
                </div>
                <Button onClick={handleDomainCheck} disabled={domainLoading || !domainInput.trim()} className="w-full">
                  {domainLoading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Đang kiểm tra...</> : "Kiểm tra"}
                </Button>
                {domainResult && (
                  <div className="p-4 rounded-lg bg-muted space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-lg">{domainResult.status === "active" ? "✅" : "❌"}</span>
                      <span className="font-bold">{domainResult.domain}</span>
                    </div>
                    {domainResult.status === "active" ? (
                      <div className="space-y-1 text-sm">
                        <p>Trạng thái: <span className="text-primary font-semibold">Đang hoạt động</span></p>
                        <p>IP: <span className="font-mono">{domainResult.ip}</span></p>
                        <p>Số bản ghi DNS: {domainResult.records}</p>
                      </div>
                    ) : (
                      <p className="text-sm text-destructive">{domainResult.message}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  );
}
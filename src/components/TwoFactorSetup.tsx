import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Shield, ShieldCheck, ShieldOff, Copy, Eye, EyeOff, Loader2, KeyRound, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import SweetAlert from "@/components/SweetAlert";

export default function TwoFactorSetup() {
  const { user, session } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<{ enabled: boolean; verified_at: string | null; backup_codes_remaining: number } | null>(null);
  const [setupData, setSetupData] = useState<{ secret: string; otpauth_url: string; backup_codes: string[] } | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [disableCode, setDisableCode] = useState("");
  const [processing, setProcessing] = useState(false);
  const [showBackupCodes, setShowBackupCodes] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [sweetAlert, setSweetAlert] = useState<{ open: boolean; type: "success" | "error" | "info" | "warning"; title: string; description?: string }>({ open: false, type: "success", title: "" });

  const invoke2FA = async (action: string, token?: string) => {
    const { data, error } = await supabase.functions.invoke("two-factor-auth", {
      body: { action, token },
    });
    if (error) throw error;
    return data;
  };

  const fetchStatus = async () => {
    try {
      const data = await invoke2FA("status");
      setStatus(data);
    } catch {
      // ignore
    }
    setLoading(false);
  };

  useEffect(() => {
    if (user) fetchStatus();
  }, [user]);

  const handleSetup = async () => {
    setProcessing(true);
    try {
      const data = await invoke2FA("setup");
      setSetupData(data);
    } catch (err: any) {
      toast({ title: "Lỗi", description: err.message, variant: "destructive" });
    }
    setProcessing(false);
  };

  const handleVerify = async () => {
    if (otpCode.length !== 6) {
      toast({ title: "Mã OTP phải có 6 chữ số", variant: "destructive" });
      return;
    }
    setProcessing(true);
    try {
      const data = await invoke2FA("verify", otpCode);
      if (data.success) {
        setSweetAlert({ open: true, type: "success", title: "2FA đã kích hoạt!", description: "Tài khoản của bạn đã được bảo vệ bởi xác thực 2 lớp" });
        setSetupData(null);
        setOtpCode("");
        fetchStatus();
      }
    } catch (err: any) {
      setSweetAlert({ open: true, type: "error", title: "Mã OTP sai", description: err.message || "Vui lòng thử lại" });
    }
    setProcessing(false);
  };

  const handleDisable = async () => {
    if (disableCode.length < 6) {
      toast({ title: "Nhập mã OTP từ ứng dụng", variant: "destructive" });
      return;
    }
    setProcessing(true);
    try {
      const data = await invoke2FA("disable", disableCode);
      if (data.success) {
        setSweetAlert({ open: true, type: "info", title: "Đã tắt 2FA", description: "Xác thực 2 lớp đã được vô hiệu hóa" });
        setDisableCode("");
        fetchStatus();
      }
    } catch (err: any) {
      setSweetAlert({ open: true, type: "error", title: "Lỗi", description: err.message || "Mã OTP không đúng" });
    }
    setProcessing(false);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Đã sao chép!" });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SweetAlert {...sweetAlert} onClose={() => setSweetAlert(prev => ({ ...prev, open: false }))} />

      {/* Status */}
      <div className="flex items-center gap-3 p-4 rounded-xl border border-border bg-muted/30">
        {status?.enabled ? (
          <>
            <ShieldCheck className="h-8 w-8 text-emerald-500" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-foreground">2FA đã bật</p>
              <p className="text-xs text-muted-foreground">
                Kích hoạt: {status.verified_at ? new Date(status.verified_at).toLocaleDateString("vi-VN") : "N/A"}
                {" • "}{status.backup_codes_remaining} mã dự phòng còn lại
              </p>
            </div>
            <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30">Đang bật</Badge>
          </>
        ) : (
          <>
            <ShieldOff className="h-8 w-8 text-muted-foreground" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-foreground">2FA chưa bật</p>
              <p className="text-xs text-muted-foreground">Bảo vệ tài khoản bằng xác thực 2 lớp (TOTP)</p>
            </div>
            <Badge variant="outline" className="text-muted-foreground">Tắt</Badge>
          </>
        )}
      </div>

      {/* Setup flow */}
      {!status?.enabled && !setupData && (
        <Button onClick={handleSetup} disabled={processing} className="w-full gap-2">
          {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />}
          Thiết lập xác thực 2 lớp
        </Button>
      )}

      {/* QR Code & Secret */}
      {setupData && (
        <Card className="border-primary/20">
          <CardContent className="p-5 space-y-5">
            <div className="text-center space-y-3">
              <Smartphone className="h-10 w-10 text-primary mx-auto" />
              <h3 className="text-sm font-bold text-foreground">Quét mã QR bằng ứng dụng Authenticator</h3>
              <p className="text-xs text-muted-foreground">
                Sử dụng Google Authenticator, Authy hoặc ứng dụng TOTP tương tự
              </p>
            </div>

            {/* QR Code using Google Charts API */}
            <div className="flex justify-center">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(setupData.otpauth_url)}`}
                alt="QR Code"
                className="rounded-lg border border-border"
                width={200}
                height={200}
              />
            </div>

            {/* Manual secret */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Hoặc nhập mã thủ công:</Label>
              <div className="flex items-center gap-2">
                <Input
                  value={showSecret ? setupData.secret : "••••••••••••••••"}
                  readOnly
                  className="font-mono text-sm"
                />
                <Button variant="ghost" size="icon" className="shrink-0" onClick={() => setShowSecret(!showSecret)}>
                  {showSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
                <Button variant="ghost" size="icon" className="shrink-0" onClick={() => copyToClipboard(setupData.secret)}>
                  <Copy className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Backup codes */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold flex items-center gap-1.5">
                  <KeyRound className="h-3.5 w-3.5" />
                  Mã dự phòng (lưu cẩn thận!)
                </Label>
                <Button variant="ghost" size="sm" className="h-6 text-[10px]" onClick={() => setShowBackupCodes(!showBackupCodes)}>
                  {showBackupCodes ? "Ẩn" : "Hiện"}
                </Button>
              </div>
              {showBackupCodes && (
                <div className="grid grid-cols-2 gap-1.5 p-3 rounded-lg bg-muted/50 border border-border">
                  {setupData.backup_codes.map((code, i) => (
                    <code key={i} className="text-xs font-mono text-foreground px-2 py-1 bg-background rounded border border-border text-center">{code}</code>
                  ))}
                </div>
              )}
              <Button variant="outline" size="sm" className="w-full gap-1.5 text-xs" onClick={() => copyToClipboard(setupData.backup_codes.join("\n"))}>
                <Copy className="h-3.5 w-3.5" /> Sao chép tất cả mã dự phòng
              </Button>
            </div>

            {/* Verify OTP */}
            <div className="space-y-2">
              <Label className="text-xs font-semibold">Nhập mã OTP từ ứng dụng để xác nhận:</Label>
              <div className="flex gap-2">
                <Input
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="000000"
                  className="font-mono text-center text-lg tracking-widest"
                  maxLength={6}
                  onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                />
                <Button onClick={handleVerify} disabled={processing || otpCode.length !== 6}>
                  {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Xác nhận"}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Disable 2FA */}
      {status?.enabled && (
        <Card>
          <CardContent className="p-5 space-y-4">
            <h3 className="text-sm font-semibold text-foreground">Tắt xác thực 2 lớp</h3>
            <p className="text-xs text-muted-foreground">Nhập mã OTP từ ứng dụng Authenticator để tắt 2FA</p>
            <div className="flex gap-2">
              <Input
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                className="font-mono text-center text-lg tracking-widest"
                maxLength={6}
              />
              <Button variant="destructive" onClick={handleDisable} disabled={processing || disableCode.length !== 6}>
                {processing ? <Loader2 className="h-4 w-4 animate-spin" /> : "Tắt 2FA"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

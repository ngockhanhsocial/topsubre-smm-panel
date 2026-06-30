import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useNavigate, useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  ShoppingCart, Wallet, LifeBuoy, Wrench, BarChart3,
  ChevronRight, ChevronLeft, CheckCircle2, Sparkles,
} from "lucide-react";

const steps = [
  {
    icon: Sparkles,
    title: "Chào mừng bạn! 🎉",
    description: "Cảm ơn bạn đã đăng ký! Hãy cùng khám phá các tính năng chính của hệ thống trong vài bước đơn giản.",
    href: "/dashboard",
  },
  {
    icon: ShoppingCart,
    title: "Đặt dịch vụ",
    description: "Chọn dịch vụ bạn cần, nhập link và số lượng. Đơn hàng sẽ được xử lý tự động trong vài phút.",
    href: "/services",
  },
  {
    icon: Wallet,
    title: "Nạp tiền tài khoản",
    description: "Nạp tiền qua chuyển khoản ngân hàng với QR code. Số dư được cộng tự động chỉ trong vài giây.",
    href: "/deposit",
  },
  {
    icon: BarChart3,
    title: "Theo dõi đơn hàng",
    description: "Xem trạng thái đơn hàng real-time, thống kê chi tiêu và lịch sử giao dịch chi tiết.",
    href: "/statistics",
  },
  {
    icon: Wrench,
    title: "Công cụ miễn phí",
    description: "Sử dụng các công cụ hữu ích: Get Link/UID, Check Token, 2FA Code và nhiều hơn nữa.",
    href: "/tools",
  },
  {
    icon: LifeBuoy,
    title: "Hỗ trợ 24/7",
    description: "Gặp vấn đề? Tạo ticket hỗ trợ hoặc liên hệ trực tiếp. Đội ngũ hỗ trợ luôn sẵn sàng giúp bạn!",
    href: "/support",
  },
];

export default function OnboardingTour() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    if (!user) return;
    const key = `onboarding_done_${user.id}`;
    if (localStorage.getItem(key)) return;
    // Show after a short delay on dashboard
    if (location.pathname === "/dashboard") {
      const timer = setTimeout(() => setOpen(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [user, location.pathname]);

  const handleFinish = () => {
    if (user) localStorage.setItem(`onboarding_done_${user.id}`, "1");
    setOpen(false);
  };

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleFinish();
    }
  };

  const step = steps[currentStep];
  const Icon = step.icon;
  const isLast = currentStep === steps.length - 1;

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleFinish(); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="items-center text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <Icon className="h-8 w-8 text-primary" />
          </div>
          <DialogTitle className="text-xl">{step.title}</DialogTitle>
          <DialogDescription className="text-base pt-2">
            {step.description}
          </DialogDescription>
        </DialogHeader>

        {/* Progress dots */}
        <div className="flex justify-center gap-1.5 py-2">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-2 rounded-full transition-all ${
                i === currentStep
                  ? "w-6 bg-primary"
                  : i < currentStep
                  ? "w-2 bg-primary/50"
                  : "w-2 bg-muted-foreground/20"
              }`}
            />
          ))}
        </div>

        <DialogFooter className="flex-row justify-between gap-2 sm:justify-between">
          {currentStep > 0 ? (
            <Button variant="ghost" size="sm" onClick={() => setCurrentStep(currentStep - 1)}>
              <ChevronLeft className="h-4 w-4 mr-1" /> Quay lại
            </Button>
          ) : (
            <Button variant="ghost" size="sm" onClick={handleFinish}>
              Bỏ qua
            </Button>
          )}
          <Button size="sm" onClick={handleNext}>
            {isLast ? (
              <>
                <CheckCircle2 className="h-4 w-4 mr-1" /> Bắt đầu ngay
              </>
            ) : (
              <>
                Tiếp theo <ChevronRight className="h-4 w-4 ml-1" />
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type AlertType = "success" | "info" | "error" | "warning" | "loading";

interface SweetAlertProps {
  open: boolean;
  type?: AlertType;
  title?: string;
  description?: string;
  onClose: () => void;
  autoClose?: number;
}

export default function SweetAlert({ open, type = "success", title, description, onClose, autoClose = 0 }: SweetAlertProps) {
  const [visible, setVisible] = useState(false);
  const [animateOut, setAnimateOut] = useState(false);

  useEffect(() => {
    if (open) {
      setVisible(true);
      setAnimateOut(false);
      if (autoClose > 0) {
        const t = setTimeout(() => handleClose(), autoClose);
        return () => clearTimeout(t);
      }
    }
  }, [open]);

  const handleClose = () => {
    setAnimateOut(true);
    setTimeout(() => { setVisible(false); onClose(); }, 250);
  };

  if (!visible) return null;

  return (
    <div className={`fixed inset-0 z-[9999] flex items-center justify-center p-4 transition-all duration-250 ${animateOut ? "opacity-0" : "opacity-100"}`}>
      {/* Overlay */}
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={handleClose} />
      {/* Modal */}
      <div className={`relative bg-card rounded-2xl shadow-2xl p-6 w-full max-w-[300px] flex flex-col items-center gap-3 border border-border/50 transition-all duration-300 ${animateOut ? "scale-90 opacity-0" : "scale-100 opacity-100 animate-[sweetBounce_0.4s_ease-out]"}`}>
        {/* Icon */}
        <div className="relative w-[72px] h-[72px]">
          {type === "success" && <SuccessIcon />}
          {type === "info" && <InfoIcon />}
          {type === "error" && <ErrorIcon />}
          {type === "warning" && <WarningIcon />}
          {type === "loading" && <LoadingIcon />}
        </div>
        {/* Title */}
        {title && <h3 className="text-base font-bold text-foreground text-center leading-tight">{title}</h3>}
        {/* Description */}
        {description && <p className="text-xs text-muted-foreground text-center leading-relaxed">{description}</p>}
        {/* Button */}
        {type !== "loading" && (
          <Button
            onClick={handleClose}
            className="mt-1 h-8 px-8 text-xs font-semibold rounded-full bg-transparent border border-primary text-primary hover:bg-primary hover:text-primary-foreground transition-all duration-200"
            variant="outline"
          >
            OK
          </Button>
        )}
      </div>
      <style>{`
        @keyframes sweetBounce {
          0% { transform: scale(0.5); opacity: 0; }
          50% { transform: scale(1.05); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes swalCheckDash {
          0% { stroke-dashoffset: 40; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes swalCircleGrow {
          0% { transform: scale(0); opacity: 0; }
          60% { transform: scale(1.1); }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes swalInfoPulse {
          0% { transform: scale(0) rotate(-10deg); opacity: 0; }
          50% { transform: scale(1.15) rotate(5deg); }
          100% { transform: scale(1) rotate(0deg); opacity: 1; }
        }
        @keyframes swalXDraw {
          0% { stroke-dashoffset: 30; }
          100% { stroke-dashoffset: 0; }
        }
        @keyframes swalExclaim {
          0% { transform: translateY(-8px); opacity: 0; }
          60% { transform: translateY(2px); }
          100% { transform: translateY(0); opacity: 1; }
        }
        @keyframes swalSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

function SuccessIcon() {
  return (
    <svg viewBox="0 0 72 72" className="w-full h-full">
      <circle cx="36" cy="36" r="34" fill="none" stroke="hsl(142, 76%, 36%)" strokeWidth="3"
        style={{ animation: "swalCircleGrow 0.5s ease-out forwards" }} />
      <circle cx="36" cy="36" r="30" fill="hsl(142, 76%, 36%)" fillOpacity="0.1"
        style={{ animation: "swalCircleGrow 0.5s ease-out 0.1s both" }} />
      <path d="M22 36 L32 46 L50 28" fill="none" stroke="hsl(142, 76%, 36%)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
        strokeDasharray="40" strokeDashoffset="40"
        style={{ animation: "swalCheckDash 0.4s ease-out 0.4s forwards" }} />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg viewBox="0 0 72 72" className="w-full h-full" style={{ animation: "swalInfoPulse 0.5s ease-out forwards" }}>
      <circle cx="36" cy="36" r="34" fill="none" stroke="hsl(221, 83%, 53%)" strokeWidth="3" />
      <circle cx="36" cy="36" r="30" fill="hsl(221, 83%, 53%)" fillOpacity="0.1" />
      <circle cx="36" cy="24" r="3" fill="hsl(221, 83%, 53%)" />
      <rect x="33.5" y="31" width="5" height="18" rx="2.5" fill="hsl(221, 83%, 53%)" />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg viewBox="0 0 72 72" className="w-full h-full">
      <circle cx="36" cy="36" r="34" fill="none" stroke="hsl(0, 84%, 60%)" strokeWidth="3"
        style={{ animation: "swalCircleGrow 0.5s ease-out forwards" }} />
      <circle cx="36" cy="36" r="30" fill="hsl(0, 84%, 60%)" fillOpacity="0.1"
        style={{ animation: "swalCircleGrow 0.5s ease-out 0.1s both" }} />
      <line x1="26" y1="26" x2="46" y2="46" stroke="hsl(0, 84%, 60%)" strokeWidth="4" strokeLinecap="round"
        strokeDasharray="30" strokeDashoffset="30"
        style={{ animation: "swalXDraw 0.3s ease-out 0.4s forwards" }} />
      <line x1="46" y1="26" x2="26" y2="46" stroke="hsl(0, 84%, 60%)" strokeWidth="4" strokeLinecap="round"
        strokeDasharray="30" strokeDashoffset="30"
        style={{ animation: "swalXDraw 0.3s ease-out 0.55s forwards" }} />
    </svg>
  );
}

function WarningIcon() {
  return (
    <svg viewBox="0 0 72 72" className="w-full h-full" style={{ animation: "swalInfoPulse 0.5s ease-out forwards" }}>
      <circle cx="36" cy="36" r="34" fill="none" stroke="hsl(38, 92%, 50%)" strokeWidth="3" />
      <circle cx="36" cy="36" r="30" fill="hsl(38, 92%, 50%)" fillOpacity="0.1" />
      <rect x="33.5" y="22" width="5" height="20" rx="2.5" fill="hsl(38, 92%, 50%)"
        style={{ animation: "swalExclaim 0.3s ease-out 0.3s both" }} />
      <circle cx="36" cy="50" r="3" fill="hsl(38, 92%, 50%)"
        style={{ animation: "swalExclaim 0.3s ease-out 0.5s both" }} />
    </svg>
  );
}

function LoadingIcon() {
  return (
    <svg viewBox="0 0 72 72" className="w-full h-full" style={{ animation: "swalSpin 1s linear infinite" }}>
      <circle cx="36" cy="36" r="30" fill="none" stroke="hsl(var(--primary))" strokeWidth="4" strokeOpacity="0.2" />
      <path d="M36 6 A30 30 0 0 1 66 36" fill="none" stroke="hsl(var(--primary))" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

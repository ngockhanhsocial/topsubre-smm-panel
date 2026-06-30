import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

// ============ SNOW EFFECT ============
function SnowEffect() {
  const [flakes, setFlakes] = useState<{ id: number; left: number; delay: number; duration: number; size: number; opacity: number }[]>([]);

  useEffect(() => {
    const arr = Array.from({ length: 50 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 5,
      duration: 5 + Math.random() * 10,
      size: 3 + Math.random() * 8,
      opacity: 0.3 + Math.random() * 0.7,
    }));
    setFlakes(arr);
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden">
      <style>{`
        @keyframes snowfall {
          0% { transform: translateY(-10px) rotate(0deg); }
          25% { transform: translateY(25vh) rotate(90deg) translateX(10px); }
          50% { transform: translateY(50vh) rotate(180deg) translateX(-10px); }
          75% { transform: translateY(75vh) rotate(270deg) translateX(5px); }
          100% { transform: translateY(105vh) rotate(360deg); }
        }
      `}</style>
      {flakes.map((f) => (
        <div
          key={f.id}
          className="absolute top-0"
          style={{
            left: `${f.left}%`,
            width: f.size,
            height: f.size,
            opacity: f.opacity,
            background: "radial-gradient(circle, white 0%, rgba(255,255,255,0.6) 50%, transparent 100%)",
            borderRadius: "50%",
            boxShadow: "0 0 4px rgba(255,255,255,0.8)",
            animation: `snowfall ${f.duration}s linear ${f.delay}s infinite`,
          }}
        />
      ))}
    </div>
  );
}

// ============ TET EFFECT ============
function TetEffect() {
  const [items, setItems] = useState<{ id: number; emoji: string; left: number; delay: number; duration: number; size: number }[]>([]);

  useEffect(() => {
    const emojis = ["🧧", "🌸", "🎋", "🏮", "💮", "🎊", "🧨", "🌺"];
    const arr = Array.from({ length: 35 }, (_, i) => ({
      id: i,
      emoji: emojis[i % emojis.length],
      left: Math.random() * 100,
      delay: Math.random() * 8,
      duration: 8 + Math.random() * 12,
      size: 14 + Math.random() * 16,
    }));
    setItems(arr);
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden">
      <style>{`
        @keyframes tetFall {
          0% { transform: translateY(-30px) rotate(0deg) scale(1); }
          30% { transform: translateY(30vh) rotate(60deg) translateX(20px) scale(0.9); }
          60% { transform: translateY(60vh) rotate(-30deg) translateX(-15px) scale(1.1); }
          100% { transform: translateY(105vh) rotate(90deg) scale(0.8); }
        }
        @keyframes tetGlow {
          0%, 100% { filter: brightness(1); }
          50% { filter: brightness(1.3) drop-shadow(0 0 6px rgba(255,50,50,0.4)); }
        }
      `}</style>
      {items.map((item) => (
        <div
          key={item.id}
          className="absolute top-0"
          style={{
            left: `${item.left}%`,
            fontSize: item.size,
            animation: `tetFall ${item.duration}s ease-in-out ${item.delay}s infinite, tetGlow 3s ease-in-out infinite`,
          }}
        >
          {item.emoji}
        </div>
      ))}
      {/* Corner decorations */}
      <div className="fixed top-0 left-0 text-4xl opacity-60 animate-bounce-gentle p-2">🏮</div>
      <div className="fixed top-0 right-0 text-4xl opacity-60 animate-bounce-gentle p-2" style={{ animationDelay: "1s" }}>🏮</div>
    </div>
  );
}

// ============ NOEL EFFECT ============
function NoelEffect() {
  const [items, setItems] = useState<{ id: number; emoji: string; left: number; delay: number; duration: number; size: number }[]>([]);

  useEffect(() => {
    const emojis = ["❄️", "🎄", "⭐", "🎁", "🔔", "🎅", "🦌", "🍪"];
    const arr = Array.from({ length: 40 }, (_, i) => ({
      id: i,
      emoji: i < 20 ? "❄️" : emojis[i % emojis.length],
      left: Math.random() * 100,
      delay: Math.random() * 6,
      duration: 6 + Math.random() * 10,
      size: i < 20 ? 10 + Math.random() * 8 : 16 + Math.random() * 12,
    }));
    setItems(arr);
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none z-[9999] overflow-hidden">
      <style>{`
        @keyframes noelFall {
          0% { transform: translateY(-20px) rotate(0deg); }
          50% { transform: translateY(50vh) rotate(180deg) translateX(15px); }
          100% { transform: translateY(105vh) rotate(360deg) translateX(-10px); }
        }
        @keyframes starTwinkle {
          0%, 100% { opacity: 0.6; filter: brightness(1); }
          50% { opacity: 1; filter: brightness(1.5) drop-shadow(0 0 8px rgba(255,215,0,0.6)); }
        }
      `}</style>
      {items.map((item) => (
        <div
          key={item.id}
          className="absolute top-0"
          style={{
            left: `${item.left}%`,
            fontSize: item.size,
            animation: `noelFall ${item.duration}s linear ${item.delay}s infinite${item.emoji === "⭐" ? ", starTwinkle 2s ease-in-out infinite" : ""}`,
          }}
        >
          {item.emoji}
        </div>
      ))}
      {/* Corner Christmas trees */}
      <div className="fixed bottom-0 left-2 text-5xl opacity-50">🎄</div>
      <div className="fixed bottom-0 right-2 text-5xl opacity-50">🎄</div>
    </div>
  );
}

// ============ MAIN COMPONENT ============
export default function SeasonalEffects() {
  const { data: themeSettings } = useQuery({
    queryKey: ["seasonal-effects"],
    queryFn: async () => {
      const { data } = await supabase
        .from("site_settings")
        .select("key, value")
        .in("key", ["theme_snow", "theme_tet", "theme_noel"]);
      const map: Record<string, string> = {};
      (data || []).forEach((s: any) => { map[s.key] = s.value; });
      return map;
    },
    staleTime: 60000,
  });

  if (!themeSettings) return null;

  return (
    <>
      {themeSettings.theme_snow === "true" && <SnowEffect />}
      {themeSettings.theme_tet === "true" && <TetEffect />}
      {themeSettings.theme_noel === "true" && <NoelEffect />}
    </>
  );
}

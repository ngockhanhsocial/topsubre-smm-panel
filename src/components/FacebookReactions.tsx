import { cn } from "@/lib/utils";

const REACTIONS = [
  { id: "like", label: "Like", emoji: "👍", color: "#1877F2" },
  { id: "love", label: "Love", emoji: "❤️", color: "#E0245E" },
  { id: "care", label: "Care", emoji: "🥰", color: "#F7B928" },
  { id: "wow", label: "Wow", emoji: "😮", color: "#F7B928" },
  { id: "haha", label: "Haha", emoji: "😆", color: "#F7B928" },
  { id: "sad", label: "Sad", emoji: "😢", color: "#F7B928" },
  { id: "angry", label: "Angry", emoji: "😡", color: "#E9710F" },
];

interface FacebookReactionsProps {
  value: string;
  onChange: (reaction: string) => void;
  multiSelect?: boolean;
}

export default function FacebookReactions({ value, onChange, multiSelect = false }: FacebookReactionsProps) {
  const selectedIds = value ? value.split(",").filter(Boolean) : [];

  const handleClick = (id: string) => {
    if (!multiSelect) {
      onChange(id);
      return;
    }
    const newSelected = selectedIds.includes(id)
      ? selectedIds.filter(s => s !== id)
      : [...selectedIds, id];
    onChange(newSelected.join(","));
  };

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium text-muted-foreground">Chọn loại cảm xúc:</p>
      <div className="flex flex-wrap gap-4 justify-center">
        {REACTIONS.map((r) => {
          const isSelected = multiSelect ? selectedIds.includes(r.id) : value === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => handleClick(r.id)}
              className="flex flex-col items-center gap-1.5 transition-transform duration-200 active:scale-90 hover:-translate-y-1"
            >
              <span className={cn(
                "text-[2.5rem] leading-none select-none transition-all duration-300 ease-out",
                isSelected ? "scale-125 drop-shadow-lg" : "scale-100 hover:scale-110"
              )}>
                {r.emoji}
              </span>
              <div className={cn(
                "w-5 h-5 rounded-full flex items-center justify-center transition-all duration-300 ease-out",
                isSelected
                  ? "bg-blue-500 text-white scale-110"
                  : "border-2 border-muted-foreground/30 scale-100"
              )}>
                {isSelected && (
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="animate-scale-in">
                    <path d="M2.5 6L5 8.5L9.5 4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { REACTIONS };

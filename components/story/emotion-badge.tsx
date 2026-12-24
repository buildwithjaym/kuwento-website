import { EmotionIcon } from "@/components/story/emotion-icon";
import { getEmotionMeta } from "@/lib/emotions";
import { cn } from "@/lib/utils";

interface EmotionBadgeProps {
  emotion: string | null | undefined;
  customEmotion?: string | null;
  size?: "sm" | "md" | "lg";
  variant?: "gold" | "dark" | "onArt";
  className?: string;
}

export function EmotionBadge({
  emotion,
  customEmotion,
  size = "sm",
  variant = "gold",
  className,
}: EmotionBadgeProps) {
  const meta = getEmotionMeta(emotion, customEmotion);

  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full border font-semibold whitespace-nowrap",
        size === "sm" && "px-2.5 py-1 text-[11px]",
        size === "md" && "px-3 py-1.5 text-xs",
        size === "lg" && "px-4 py-2 text-sm",
        variant === "gold" && "border-gold/35 bg-gold/10 text-gold",
        variant === "dark" && "border-white/10 bg-black/55 text-cream backdrop-blur-md",
        variant === "onArt" && "border-gold/40 bg-black/60 text-gold backdrop-blur-md",
        className,
      )}
    >
      <EmotionIcon
        emotion={emotion}
        strokeWidth={2.3}
        className={cn(
          size === "lg" ? "size-[18px]" : size === "md" ? "size-4" : "size-3.5",
        )}
      />
      <span>{meta.label}</span>
    </span>
  );
}

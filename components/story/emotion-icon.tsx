import { createElement } from "react";
import {
  Bird,
  CloudRain,
  Feather,
  Heart,
  HeartCrack,
  MoonStar,
  Smile,
  Sparkles,
  Star,
  type LucideIcon,
} from "lucide-react";
import { getEmotionMeta } from "@/lib/emotions";
import { cn } from "@/lib/utils";

const EMOTION_ICONS: Record<string, LucideIcon> = {
  happy: Smile,
  grateful: Heart,
  hopeful: Sparkles,
  lonely: CloudRain,
  peaceful: Bird,
  reflective: MoonStar,
  missing_someone: HeartCrack,
  inspired: Star,
  other: Feather,
};

export function getEmotionIcon(emotion: string | null | undefined): LucideIcon {
  return EMOTION_ICONS[emotion ?? ""] ?? Feather;
}

interface EmotionIconProps {
  emotion: string | null | undefined;
  className?: string;
  strokeWidth?: number;
}

/** Line icon for an emotion (no emoji glyphs anywhere in the UI). */
export function EmotionIcon({
  emotion,
  className,
  strokeWidth = 2,
}: EmotionIconProps) {
  return createElement(getEmotionIcon(emotion), {
    "aria-hidden": true,
    className,
    strokeWidth,
  });
}

/**
 * Emotion icon inside a tinted circular chip, colored by the emotion's
 * accent glow. Used on filter chips, pickers, and compact lists.
 */
export function EmotionChipIcon({
  emotion,
  size = "sm",
  className,
}: {
  emotion: string | null | undefined;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const meta = getEmotionMeta(emotion);
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-full border",
        size === "sm" && "size-5",
        size === "md" && "size-6",
        size === "lg" && "size-10",
        className,
      )}
      style={{
        color: `rgb(${meta.glow})`,
        borderColor: `rgba(${meta.glow}, 0.32)`,
        backgroundColor: `rgba(${meta.glow}, 0.12)`,
      }}
    >
      <EmotionIcon
        emotion={emotion}
        className={
          size === "sm" ? "size-3" : size === "md" ? "size-3.5" : "size-[19px]"
        }
        strokeWidth={size === "lg" ? 2 : 2.2}
      />
    </span>
  );
}

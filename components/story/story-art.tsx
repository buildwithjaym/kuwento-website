import { EmotionIcon } from "@/components/story/emotion-icon";
import { getEmotionMeta } from "@/lib/emotions";
import { cn } from "@/lib/utils";

interface StoryArtProps {
  emotion: string | null | undefined;
  customEmotion?: string | null;
  seed?: string;
  variant?: "thumb" | "hero" | "banner";
  className?: string;
}

/**
 * Warm, golden story artwork generated from the story's emotion. No external
 * images are required, so cards load instantly and always match the palette.
 */
export function StoryArt({
  emotion,
  customEmotion,
  seed = "LetItOut",
  variant = "thumb",
  className,
}: StoryArtProps) {
  const meta = getEmotionMeta(emotion, customEmotion);
  // Deterministic pseudo-random offsets from the story id.
  const hash = Array.from(seed).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, 7);
  const x1 = 20 + (hash % 45);
  const y1 = 18 + (hash % 30);
  const x2 = 60 + (hash % 30);

  return (
    <div
      aria-hidden
      className={cn(
        "relative isolate overflow-hidden bg-[#0d0d10]",
        variant === "thumb" && "rounded-xl",
        variant === "hero" && "rounded-3xl",
        variant === "banner" && "rounded-2xl",
        className,
      )}
      style={{
        backgroundImage: `
          radial-gradient(95% 85% at ${x1}% ${y1}%, rgba(${meta.glow}, 0.42) 0%, rgba(${meta.glow}, 0.12) 38%, transparent 70%),
          radial-gradient(80% 70% at ${x2}% 105%, rgba(255, 198, 41, 0.34) 0%, transparent 65%),
          linear-gradient(165deg, #221b0d 0%, #121114 48%, #0a0a0c 100%)
        `,
      }}
    >
      {/* star sparkles */}
      <span className="absolute top-[14%] left-[16%] size-1 rounded-full bg-white/70" />
      <span className="absolute top-[26%] right-[18%] size-1.5 animate-twinkle rounded-full bg-gold/80 shadow-[0_0_10px_2px_rgba(255,198,41,0.6)]" />
      <span className="absolute bottom-[22%] left-[22%] size-1 rounded-full bg-white/40" />
      <span className="absolute top-[48%] right-[28%] size-1 rounded-full bg-white/50" />
      <span className="absolute right-[12%] bottom-[16%] size-1 rounded-full bg-gold/60" />
      {/* horizon glow */}
      <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />

      {variant === "banner" ? (
        <div className="absolute inset-0 grid place-items-center">
          <span className="font-script text-gold-gradient text-5xl drop-shadow-[0_4px_20px_rgba(255,198,41,0.4)]">
            LetItOut
          </span>
        </div>
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          <span
            className={cn(
              "animate-float grid place-items-center",
              variant === "hero" ? "size-[104px] sm:size-[128px]" : "size-12",
            )}
            style={{
              color: `rgb(${meta.glow})`,
              filter: `drop-shadow(0 0 22px rgba(${meta.glow}, 0.5))`,
            }}
          >
            <EmotionIcon
              emotion={emotion}
              strokeWidth={1.6}
              className={variant === "hero" ? "size-[64px] sm:size-[80px]" : "size-7"}
            />
          </span>
        </div>
      )}
    </div>
  );
}

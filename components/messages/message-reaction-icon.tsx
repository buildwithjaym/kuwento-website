import { Angry, Frown, Heart, Laugh, ThumbsUp } from "lucide-react";
import type { ReactionKey } from "@/lib/data/messages";
import { REACTION_META } from "@/lib/message-reactions";
import { cn } from "@/lib/utils";

function WowGlyph({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="9" />
      <circle cx="9" cy="9.8" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="9.8" r="1" fill="currentColor" stroke="none" />
      <ellipse cx="12" cy="15" rx="2.3" ry="2.8" />
    </svg>
  );
}

function ReactionGlyph({
  reaction,
  className,
}: {
  reaction: ReactionKey;
  className?: string;
}) {
  switch (reaction) {
    case "like":
      return <ThumbsUp aria-hidden className={className} strokeWidth={2.3} />;
    case "love":
      return (
        <Heart
          aria-hidden
          className={className}
          strokeWidth={1.9}
          fill="currentColor"
        />
      );
    case "haha":
      return <Laugh aria-hidden className={className} strokeWidth={2.1} />;
    case "wow":
      return <WowGlyph className={className} />;
    case "sad":
      return <Frown aria-hidden className={className} strokeWidth={2.1} />;
    case "angry":
      return <Angry aria-hidden className={className} strokeWidth={2.1} />;
  }
}

/**
 * Colored Facebook-style reaction badge. Drawn with Lucide + a small custom
 * SVG glyph so every device renders the same artwork (no emoji fonts).
 */
export function ReactionIcon({
  reaction,
  className,
}: {
  reaction: ReactionKey;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "relative inline-grid shrink-0 place-items-center rounded-full bg-gradient-to-br text-white shadow-[0_3px_8px_-2px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.38)] ring-1 ring-black/25",
        REACTION_META[reaction].gradient,
        className ?? "size-5",
      )}
    >
      <ReactionGlyph
        reaction={reaction}
        className="size-[64%] drop-shadow-[0_1px_1px_rgba(0,0,0,0.35)]"
      />
    </span>
  );
}

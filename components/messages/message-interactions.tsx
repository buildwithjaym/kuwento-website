"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Loader2,
  Reply,
  SmilePlus,
  Trash2,
} from "lucide-react";
import type {
  ReactionCounts,
  ReactionKey,
  ThreadMessage,
} from "@/lib/data/messages";
import {
  activeReactions,
  REACTION_KEYS,
  REACTION_META,
} from "@/lib/message-reactions";
import { cn } from "@/lib/utils";
import { ReactionIcon } from "@/components/messages/message-reaction-icon";

interface ReactionAnchor {
  top: number;
  bottom: number;
  left: number;
  width: number;
}

interface ReactionPickerProps {
  anchor: ReactionAnchor;
  currentReaction: ReactionKey | null;
  disabled?: boolean;
  onSelect: (reaction: ReactionKey) => void;
  onClose: () => void;
}

function ReactionPicker({
  anchor,
  currentReaction,
  disabled = false,
  onSelect,
  onClose,
}: ReactionPickerProps) {
  const trayRef = useRef<HTMLDivElement>(null);
  const iconRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null,
  );

  useLayoutEffect(() => {
    const tray = trayRef.current;
    if (!tray) return;
    const margin = 10;
    const width = tray.offsetWidth;
    const height = tray.offsetHeight;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;

    let left = anchor.left + anchor.width / 2 - width / 2;
    left = Math.max(margin, Math.min(left, viewportWidth - width - margin));

    let top = anchor.top - height - 10;
    if (top < margin) {
      top = Math.min(
        viewportHeight - height - margin,
        anchor.bottom + 10,
      );
    }

    setCoords({ top, left });
  }, [anchor]);

  useEffect(() => {
    const closeOnViewportChange = () => onClose();
    window.addEventListener("resize", closeOnViewportChange);
    // Capture scroll so scrolling the message list closes the floating tray.
    window.addEventListener("scroll", closeOnViewportChange, true);
    return () => {
      window.removeEventListener("resize", closeOnViewportChange);
      window.removeEventListener("scroll", closeOnViewportChange, true);
    };
  }, [onClose]);

  function resetDock() {
    for (const button of iconRefs.current) {
      if (button) button.style.transform = "";
    }
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType === "touch") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    for (const button of iconRefs.current) {
      if (!button) continue;
      const rect = button.getBoundingClientRect();
      const center = rect.left + rect.width / 2;
      const distance = Math.abs(event.clientX - center);
      const influence = Math.max(0, 1 - distance / (rect.width * 1.55));
      // Smoothstep makes icons lift gently as the pointer approaches.
      const eased = influence * influence * (3 - 2 * influence);
      button.style.transform = `translateY(${(-eased * 8).toFixed(2)}px) scale(${(1 + eased * 0.2).toFixed(3)})`;
    }
  }

  function focusByOffset(offset: number) {
    const total = REACTION_KEYS.length;
    const activeIndex = iconRefs.current.findIndex(
      (button) => button === document.activeElement,
    );
    const start = activeIndex < 0 ? 0 : activeIndex;
    const next = ((start + offset) % total + total) % total;
    iconRefs.current[next]?.focus();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      focusByOffset(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      focusByOffset(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      iconRefs.current[0]?.focus();
    } else if (event.key === "End") {
      event.preventDefault();
      iconRefs.current[REACTION_KEYS.length - 1]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
  }

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      ref={trayRef}
      data-reaction-picker="true"
      role="group"
      aria-label="Choose a reaction"
      onKeyDown={handleKeyDown}
      onPointerMove={handlePointerMove}
      onPointerLeave={resetDock}
      style={{
        top: coords?.top ?? -9999,
        left: coords?.left ?? -9999,
        visibility: coords ? "visible" : "hidden",
      }}
      className="fixed z-[90] flex items-center gap-0.5 rounded-full border border-white/10 bg-[#1b1b1f]/95 px-2 py-1.5 shadow-[0_18px_40px_-12px_rgba(0,0,0,0.9),0_0_0_1px_rgba(255,198,41,0.08)] backdrop-blur-md animate-picker-in"
    >
      {REACTION_KEYS.map((key, index) => {
        const meta = REACTION_META[key];
        const selected = currentReaction === key;
        return (
          <div key={key} className="group/icon relative">
            <span className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 translate-y-1 rounded-full border border-white/10 bg-ink/95 px-2 py-0.5 text-[10px] font-bold whitespace-nowrap text-cream opacity-0 shadow-lg transition-all duration-150 group-hover/icon:translate-y-0 group-hover/icon:opacity-100 group-focus-within/icon:translate-y-0 group-focus-within/icon:opacity-100">
              {meta.label}
            </span>
            <button
              ref={(node) => {
                iconRefs.current[index] = node;
              }}
              type="button"
              disabled={disabled}
              onClick={() => onSelect(key)}
              aria-label={
                selected
                  ? `Remove your ${meta.label} reaction`
                  : `React with ${meta.label}`
              }
              aria-pressed={selected}
              title={meta.label}
              className={cn(
                "reaction-dock-icon relative grid size-9 place-items-center rounded-full outline-none transition-[transform,filter,box-shadow] duration-200 ease-out hover:brightness-110 focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1b1f] active:brightness-95 disabled:cursor-wait disabled:opacity-60",
                selected &&
                  "ring-2 ring-gold/80 ring-offset-2 ring-offset-[#1b1b1f]",
              )}
            >
              <ReactionIcon reaction={key} className="size-8" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}

/** Interactive reaction pills (counts + the viewer's own highlight). */
export function ReactionSummary({
  counts,
  myReaction,
  onToggle,
  disabled = false,
}: {
  counts: ReactionCounts;
  myReaction: ReactionKey | null;
  onToggle: (reaction: ReactionKey) => void;
  disabled?: boolean;
}) {
  const reactions = activeReactions(counts);
  if (reactions.length === 0) return null;

  return (
    <div
      role="group"
      aria-label="Reactions"
      className="flex flex-wrap items-center gap-1"
    >
      {reactions.map((key) => {
        const meta = REACTION_META[key];
        const mine = myReaction === key;
        const count = counts[key] ?? 0;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onToggle(key)}
            disabled={disabled}
            aria-pressed={mine}
            aria-label={`${count} ${meta.label} ${
              count === 1 ? "reaction" : "reactions"
            }${mine ? ", remove yours" : ", react"}`}
            title={
              mine
                ? `Remove your ${meta.label} reaction`
                : `React with ${meta.label}`
            }
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[11px] leading-none font-bold tabular-nums text-cream/85 shadow-[0_2px_8px_-4px_rgba(0,0,0,0.8)] transition-all duration-200 outline-none hover:scale-[1.05] hover:bg-white/[0.08] hover:text-cream focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-90 disabled:cursor-wait disabled:opacity-60 animate-reaction-pop",
              mine
                ? cn(meta.accent, "text-cream")
                : "border-white/10 bg-white/[0.045]",
            )}
          >
            <ReactionIcon reaction={key} className="size-[18px]" />
            <span>{count}</span>
          </button>
        );
      })}
    </div>
  );
}

function DeleteAction({
  onDelete,
  deleting = false,
  disabled = false,
}: {
  onDelete: () => void;
  deleting?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onDelete}
      disabled={deleting || disabled}
      aria-label="Delete message"
      title="Delete message"
      className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-semibold text-ash/80 transition-all outline-none hover:bg-red-400/10 hover:text-red-200 focus-visible:ring-2 focus-visible:ring-red-400/60 active:scale-95 disabled:cursor-wait disabled:opacity-50"
    >
      {deleting ? (
        <Loader2 aria-hidden className="size-3.5 animate-spin" />
      ) : (
        <Trash2 aria-hidden className="size-3.5" />
      )}
      Delete
    </button>
  );
}

interface MessageInteractionsProps {
  message: ThreadMessage;
  signedIn: boolean;
  interactionsReady: boolean;
  pending?: boolean;
  align?: "start" | "end";
  onToggleReaction: (message: ThreadMessage, reaction: ReactionKey) => void;
  onReply?: (message: ThreadMessage) => void;
  onRequireSignIn?: () => void;
  onDelete?: () => void;
  deleting?: boolean;
  className?: string;
}

/**
 * Per-message interaction area: reaction chips, a React trigger with a floating
 * Facebook-style reaction tray whose icons lift toward the pointer, Reply, and
 * an optional Delete action. The tray is portalled to escape scroll clipping.
 */
export function MessageInteractions({
  message,
  signedIn,
  interactionsReady,
  pending = false,
  align = "start",
  onToggleReaction,
  onReply,
  onRequireSignIn,
  onDelete,
  deleting = false,
  className,
}: MessageInteractionsProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [anchor, setAnchor] = useState<ReactionAnchor | null>(null);
  const [burst, setBurst] = useState<{
    id: number;
    reaction: ReactionKey;
    x: number;
    y: number;
  } | null>(null);

  const closePicker = useCallback(() => {
    setPickerOpen(false);
  }, []);

  useEffect(() => {
    if (!pickerOpen) return;

    function handlePointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-reaction-picker]")) return;
      if (triggerRef.current?.contains(target)) return;
      setPickerOpen(false);
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPickerOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [pickerOpen]);

  if (!interactionsReady) {
    if (!onDelete) return null;
    return (
      <div
        className={cn(
          "flex",
          align === "end" ? "justify-end" : "justify-start",
          className,
        )}
      >
        <DeleteAction
          onDelete={onDelete}
          deleting={deleting}
          disabled={pending}
        />
      </div>
    );
  }

  function toggleFromSummary(reaction: ReactionKey) {
    if (!signedIn) {
      onRequireSignIn?.();
      return;
    }
    if (pending) return;
    onToggleReaction(message, reaction);
  }

  function openPicker() {
    if (!signedIn) {
      onRequireSignIn?.();
      return;
    }
    if (pending) return;
    if (pickerOpen) {
      setPickerOpen(false);
      return;
    }
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setAnchor({
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      width: rect.width,
    });
    setPickerOpen(true);
  }

  function handleSelect(reaction: ReactionKey) {
    if (pending) return;
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect && message.my_reaction !== reaction) {
      setBurst({
        id: Date.now(),
        reaction,
        x: rect.left + rect.width / 2,
        y: rect.top,
      });
    }
    setPickerOpen(false);
    onToggleReaction(message, reaction);
  }

  function requestReply() {
    if (!signedIn) {
      onRequireSignIn?.();
      return;
    }
    if (pending) return;
    onReply?.(message);
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-1",
        align === "end" ? "items-end" : "items-start",
        className,
      )}
    >
      <ReactionSummary
        counts={message.reactions}
        myReaction={message.my_reaction}
        onToggle={toggleFromSummary}
        disabled={pending}
      />

      <div className="flex flex-wrap items-center gap-0.5">
        <button
          ref={triggerRef}
          type="button"
          onClick={openPicker}
          disabled={pending}
          aria-expanded={pickerOpen}
          aria-label="React to this message"
          title="React"
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-semibold text-ash/80 transition-all outline-none hover:scale-[1.03] hover:bg-white/[0.06] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95 disabled:cursor-wait disabled:opacity-50",
            pickerOpen && "bg-white/[0.06] text-gold",
          )}
        >
          {pending ? (
            <Loader2 aria-hidden className="size-3.5 animate-spin" />
          ) : (
            <SmilePlus aria-hidden className="size-3.5" strokeWidth={2.2} />
          )}
          React
        </button>

        {onReply ? (
          <button
            type="button"
            onClick={requestReply}
            disabled={pending}
            aria-label="Reply to this message"
            title="Reply to this message"
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10.5px] font-semibold text-ash/80 transition-all outline-none hover:scale-[1.03] hover:bg-white/[0.06] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95 disabled:cursor-wait disabled:opacity-50"
          >
            <Reply aria-hidden className="size-3.5" strokeWidth={2.2} />
            Reply
          </button>
        ) : null}

        {onDelete ? (
          <DeleteAction
            onDelete={onDelete}
            deleting={deleting}
            disabled={pending}
          />
        ) : null}
      </div>

      {pickerOpen && anchor ? (
        <ReactionPicker
          anchor={anchor}
          currentReaction={message.my_reaction}
          disabled={pending}
          onSelect={handleSelect}
          onClose={closePicker}
        />
      ) : null}

      {burst && typeof document !== "undefined"
        ? createPortal(
            <span
              key={burst.id}
              aria-hidden
              onAnimationEnd={() => setBurst(null)}
              style={{ left: burst.x, top: burst.y }}
              className="pointer-events-none fixed z-[95] animate-reaction-burst"
            >
              <ReactionIcon reaction={burst.reaction} className="size-8" />
            </span>,
            document.body,
          )
        : null}
    </div>
  );
}

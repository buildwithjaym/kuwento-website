"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FilePenLine, Trash2 } from "lucide-react";
import {
  clearDraft,
  draftSummary,
  hasDraftContent,
  readDraft,
  type StoryDraft,
} from "@/lib/drafts";

/** Shows an in-progress device draft so a returning writer can resume it. */
export function DraftResumeCard({ username }: { username: string }) {
  const [draft, setDraft] = useState<StoryDraft | null>(null);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const saved = readDraft(username);
      setDraft(saved && hasDraftContent(saved) ? saved : null);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [username]);

  if (!draft) return null;

  return (
    <section
      aria-label="In-progress draft"
      className="surface-card animate-rise mt-4 flex flex-col gap-3 rounded-2xl border-gold/25 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-gold/30 bg-gold/10 text-gold">
          <FilePenLine aria-hidden className="size-4" />
        </span>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-cream">
            You have a draft saved on this device.
          </p>
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ash">
            {draftSummary(draft)}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link
          href="/share"
          className="inline-flex items-center gap-1.5 rounded-full bg-gold px-4 py-2 text-xs font-bold text-ink transition-all hover:brightness-105 active:scale-95"
        >
          Continue draft
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
        <button
          type="button"
          onClick={() => {
            clearDraft(username);
            setDraft(null);
          }}
          className="inline-flex items-center gap-1 rounded-full border border-white/10 px-3 py-2 text-xs font-semibold text-ash transition-colors outline-none hover:border-red-400/40 hover:text-red-300 focus-visible:ring-2 focus-visible:ring-gold/70"
        >
          <Trash2 aria-hidden className="size-3.5" />
          Discard
        </button>
      </div>
    </section>
  );
}

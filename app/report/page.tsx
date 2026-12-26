import type { Metadata } from "next";
import { Flag, ShieldCheck } from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { ReportBrowser } from "@/components/report/report-browser";
import { getApprovedStories } from "@/lib/data/stories";

export const instant = false;

export const metadata: Metadata = {
  title: "Report a Story",
  description:
    "Help keep LetItOut safe. Reports are anonymous and reviewed by our moderators.",
};

export default async function ReportPage() {
  const { stories } = await getApprovedStories();

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/more" />
        <span className="text-[11px] font-semibold tracking-[0.18em] text-gold/90 uppercase">
          Report a Story
        </span>
        <span className="size-10" aria-hidden />
      </div>

      <header className="animate-rise mt-6">
        <h1 className="font-display text-[32px] leading-[1.1] font-medium tracking-tight text-cream sm:text-4xl">
          Help keep LetItOut safe.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ash">
          Found a story that breaks our Community Guidelines? Pick it below and tell
          us why. Reports are completely anonymous.
        </p>
      </header>

      <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-gold/15 bg-gold/[0.06] px-4 py-3 text-xs leading-relaxed text-cream/80">
        <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-gold" />
        Our moderators never see who reported a story. Reports are reviewed by a
        human before any action is taken.
      </div>

      <div className="mt-5 flex items-center gap-2 text-xs text-ash">
        <Flag aria-hidden className="size-3.5 text-gold" />
        {stories.length > 0
          ? `${stories.length} published ${stories.length === 1 ? "story" : "stories"} available`
          : "Published stories appear here for reporting"}
      </div>

      <ReportBrowser stories={stories} />
    </div>
  );
}

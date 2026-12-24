import type { Metadata } from "next";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { BackButton } from "@/components/layout/back-button";
import { CONTENT_PAGES, type ContentSlug } from "@/lib/content";

export function contentMetadata(slug: ContentSlug): Metadata {
  const page = CONTENT_PAGES[slug];
  return {
    title: page.eyebrow,
    description: page.intro,
  };
}

export function ContentPageView({ slug }: { slug: ContentSlug }) {
  const page = CONTENT_PAGES[slug];

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-[max(14px,env(safe-area-inset-top))] pb-28 md:px-8 md:pt-10 md:pb-16">
      <div className="flex items-center justify-between">
        <BackButton fallbackHref="/more" />
        <span className="text-[11px] font-semibold tracking-[0.18em] text-gold/90 uppercase">
          {page.eyebrow}
        </span>
        <span className="size-10" aria-hidden />
      </div>

      <header className="animate-rise mt-6">
        <h1 className="font-display text-[32px] leading-[1.1] font-medium tracking-tight text-cream sm:text-4xl">
          {page.title}
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ash">{page.intro}</p>
      </header>

      <div className="mt-7 space-y-4">
        {page.sections.map((section, index) => (
          <section
            key={section.heading}
            className="surface-card animate-rise rounded-2xl p-5 md:p-6"
            style={{ animationDelay: `${index * 60}ms` }}
          >
            <h2 className="font-display text-xl leading-snug font-medium text-gold">
              {section.heading}
            </h2>
            {section.paragraphs?.map((paragraph) => (
              <p
                key={paragraph}
                className="mt-2.5 text-[14.5px] leading-[1.8] text-cream/85"
              >
                {paragraph}
              </p>
            ))}
            {section.bullets ? (
              <ul className="mt-3 space-y-2">
                {section.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex items-start gap-2.5 text-[14.5px] leading-[1.7] text-cream/85"
                  >
                    <span
                      aria-hidden
                      className="mt-2 size-1.5 shrink-0 rounded-full bg-gold shadow-[0_0_8px_rgba(255,198,41,0.8)]"
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </div>

      <div className="mt-7 flex flex-col gap-2.5 sm:flex-row">
        <Link
          href="/explore"
          className="flex flex-1 items-center justify-center rounded-full border border-white/12 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-cream transition-colors hover:border-gold/40 hover:text-gold"
        >
          Explore stories
        </Link>
        <Link
          href="/share"
          className="flex flex-1 items-center justify-center gap-2 rounded-full bg-gold px-5 py-3 text-sm font-bold text-ink shadow-[0_10px_28px_-10px_rgba(255,198,41,0.8)] transition-all hover:brightness-105"
        >
          <Sparkles aria-hidden className="size-4" />
          Share your kwento
        </Link>
      </div>
    </div>
  );
}

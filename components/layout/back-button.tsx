"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export function BackButton({
  fallbackHref = "/",
  className,
  label = "Go back",
}: {
  fallbackHref?: string;
  className?: string;
  label?: string;
}) {
  const router = useRouter();

  function handleBack() {
    if (window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackHref);
    }
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label={label}
      className={cn(
        "grid size-10 shrink-0 place-items-center rounded-full text-cream/90 transition-colors outline-none hover:bg-white/[0.06] hover:text-gold focus-visible:ring-2 focus-visible:ring-gold/70 active:scale-95",
        className,
      )}
    >
      <ChevronLeft aria-hidden className="size-6" strokeWidth={2.2} />
    </button>
  );
}

import { Skeleton } from "@/components/ui/skeleton";

interface PageLoadingProps {
  variant?: "map" | "cards" | "form" | "story";
}

/** Smooth, lightweight loading state shown during route transitions. */
export function PageLoading({ variant = "cards" }: PageLoadingProps) {
  if (variant === "map") {
    return (
      <div className="relative h-[calc(100dvh-66px-env(safe-area-inset-bottom,0px))] w-full overflow-hidden bg-[#07101f] md:h-dvh">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_55%_48%,rgba(255,198,41,0.08),transparent_70%)]"
        />
        <div className="flex items-center justify-between px-4 pt-4 sm:px-6 md:px-8 md:pt-5">
          <Skeleton className="h-9 w-40 rounded-full bg-white/[0.06]" />
          <Skeleton className="size-10 rounded-full bg-white/[0.06]" />
        </div>
        <div className="mt-3 flex gap-2 px-4 sm:px-6 md:px-8">
          <Skeleton className="h-8 w-16 rounded-full bg-white/[0.06]" />
          <Skeleton className="h-8 w-24 rounded-full bg-white/[0.06]" />
          <Skeleton className="h-8 w-24 rounded-full bg-white/[0.06]" />
          <Skeleton className="h-8 w-24 rounded-full bg-white/[0.06]" />
        </div>
        <div className="absolute inset-0 grid place-items-center">
          <div className="glass-dark animate-pop flex items-center gap-2.5 rounded-full px-4 py-2 text-xs text-cream/85">
            <span className="size-2 animate-ping rounded-full bg-gold" />
            Loading Philippine map…
          </div>
        </div>
      </div>
    );
  }

  if (variant === "form") {
    return (
      <div className="mx-auto w-full max-w-xl px-4 pt-6 pb-28 md:px-8 md:pt-10">
        <div className="flex items-center justify-between">
          <Skeleton className="size-10 rounded-full bg-white/[0.06]" />
          <Skeleton className="h-5 w-32 rounded-full bg-white/[0.06]" />
          <Skeleton className="size-10 rounded-full bg-white/[0.06]" />
        </div>
        <div className="mt-5 grid grid-cols-4 gap-2">
          <Skeleton className="h-11 rounded-2xl bg-white/[0.06]" />
          <Skeleton className="h-11 rounded-2xl bg-white/[0.06]" />
          <Skeleton className="h-11 rounded-2xl bg-white/[0.06]" />
          <Skeleton className="h-11 rounded-2xl bg-white/[0.06]" />
        </div>
        <Skeleton className="mt-5 h-80 w-full rounded-3xl bg-white/[0.05]" />
      </div>
    );
  }

  if (variant === "story") {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 pt-6 pb-28 md:px-8 md:pt-10">
        <Skeleton className="h-10 w-24 rounded-full bg-white/[0.06]" />
        <Skeleton className="mt-5 h-44 w-full rounded-3xl bg-white/[0.05]" />
        <Skeleton className="mt-5 h-8 w-2/3 rounded-xl bg-white/[0.06]" />
        <Skeleton className="mt-3 h-36 w-full rounded-2xl bg-white/[0.04]" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pt-6 pb-28 md:px-8 md:pt-10">
      <div className="flex items-center justify-between">
        <Skeleton className="h-9 w-44 rounded-xl bg-white/[0.06]" />
        <Skeleton className="h-10 w-28 rounded-full bg-white/[0.06]" />
      </div>
      <div className="mt-5 flex gap-2">
        <Skeleton className="h-9 w-20 rounded-full bg-white/[0.06]" />
        <Skeleton className="h-9 w-24 rounded-full bg-white/[0.06]" />
        <Skeleton className="h-9 w-24 rounded-full bg-white/[0.06]" />
      </div>
      <div className="mt-6 grid gap-3.5 sm:grid-cols-2">
        <Skeleton className="h-36 rounded-2xl bg-white/[0.05]" />
        <Skeleton className="h-36 rounded-2xl bg-white/[0.05]" />
        <Skeleton className="h-36 rounded-2xl bg-white/[0.05]" />
        <Skeleton className="h-36 rounded-2xl bg-white/[0.05]" />
      </div>
    </div>
  );
}

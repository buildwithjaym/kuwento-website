"use client";

import { useTransition } from "react";
import { Loader2, LogOut } from "lucide-react";
import { signOutAction } from "@/app/login/actions";
import { cn } from "@/lib/utils";

export function SignOutButton({
  className,
  label = "Sign out",
  compact = false,
}: {
  className?: string;
  label?: string;
  compact?: boolean;
}) {
  const [isPending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={isPending}
      onClick={() => startTransition(() => signOutAction())}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-cream/85 transition-colors outline-none hover:border-red-300/40 hover:text-red-200 focus-visible:ring-2 focus-visible:ring-gold/70 disabled:opacity-60",
        className,
      )}
    >
      {isPending ? (
        <Loader2 aria-hidden className="size-3.5 animate-spin" />
      ) : (
        <LogOut aria-hidden className="size-3.5" />
      )}
      {compact ? null : label}
      {compact ? <span className="sr-only">{label}</span> : null}
    </button>
  );
}

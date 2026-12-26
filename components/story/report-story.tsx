"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Flag, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { submitReportAction } from "@/app/actions/reports";
import { REPORT_REASONS, REPORT_REASON_VALUES } from "@/lib/validation";
import { cn } from "@/lib/utils";

interface ReportDialogButtonProps {
  storyId: string;
  triggerLabel?: string;
  variant?: "text" | "outline";
  className?: string;
}

type Reason = (typeof REPORT_REASON_VALUES)[number];

export function ReportDialogButton({
  storyId,
  triggerLabel = "Report",
  variant = "text",
  className,
}: ReportDialogButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) {
      setReason(null);
      setDetails("");
      setError("");
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!reason) {
      setError("Choose a reason so our moderators know what to check.");
      return;
    }
    startTransition(async () => {
      const result = await submitReportAction({
        storyId,
        reason,
        details: details.trim(),
      });
      if (result.ok) {
        toast.success("Report sent. Thank you for helping keep LetItOut safe.");
        handleOpenChange(false);
      } else {
        setError(result.error);
        toast.error(result.error);
      }
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          variant === "text" &&
            "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-semibold text-ash transition-colors outline-none hover:text-red-300 focus-visible:ring-2 focus-visible:ring-gold/70",
          variant === "outline" &&
            "inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.03] px-3.5 py-2 text-xs font-semibold text-cream/85 transition-colors outline-none hover:border-red-300/40 hover:text-red-200 focus-visible:ring-2 focus-visible:ring-gold/70",
          className,
        )}
      >
        <Flag aria-hidden className="size-3.5" />
        {triggerLabel}
      </button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-md border-white/10 bg-[#17171a] text-cream ring-white/10">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-medium text-cream">
              Report this story
            </DialogTitle>
            <DialogDescription className="text-[13px] leading-relaxed text-ash">
              Help keep LetItOut safe. Reports are anonymous and reviewed by our
              moderators.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2" role="radiogroup" aria-label="Report reason">
              {REPORT_REASONS.map((item, index) => {
                const active = reason === item.value;
                const id = `report-reason-${index}`;
                return (
                  <button
                    key={item.value}
                    type="button"
                    id={id}
                    role="radio"
                    aria-checked={active}
                    onClick={() => setReason(item.value)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition-all outline-none focus-visible:ring-2 focus-visible:ring-gold/70",
                      active
                        ? "border-gold/60 bg-gold/[0.1] text-cream"
                        : "border-white/[0.08] bg-white/[0.02] text-cream/80 hover:border-gold/30",
                    )}
                  >
                    {item.label}
                    <span
                      className={cn(
                        "grid size-5 shrink-0 place-items-center rounded-full border",
                        active ? "border-gold bg-gold text-ink" : "border-white/20",
                      )}
                    >
                      {active ? <Check aria-hidden className="size-3" strokeWidth={3} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="report-details"
                className="text-xs font-medium text-ash"
              >
                More details <span className="text-ash/60">(optional)</span>
              </label>
              <textarea
                id="report-details"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                maxLength={300}
                rows={3}
                placeholder="Tell us what's wrong with this story…"
                className="mt-1.5 w-full resize-none rounded-xl border border-white/10 bg-[#101012] p-3 text-sm leading-relaxed text-cream placeholder:text-ash/55 outline-none transition-colors focus:border-gold/60 focus:ring-2 focus:ring-gold/25"
              />
            </div>

            {error ? (
              <p role="alert" className="text-xs leading-relaxed text-red-300">
                {error}
              </p>
            ) : null}

            <DialogFooter className="border-white/10 bg-white/[0.03]">
              <button
                type="button"
                onClick={() => handleOpenChange(false)}
                disabled={isPending}
                className="rounded-full border border-white/12 px-4 py-2 text-xs font-semibold text-cream/85 transition-colors hover:border-white/25 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gold px-4 py-2 text-xs font-bold text-ink transition-all hover:brightness-105 disabled:opacity-60"
              >
                {isPending ? (
                  <Loader2 aria-hidden className="size-3.5 animate-spin" />
                ) : (
                  <Flag aria-hidden className="size-3.5" />
                )}
                Submit report
              </button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

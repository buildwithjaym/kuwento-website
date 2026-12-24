"use client";

import { useSyncExternalStore } from "react";
import {
  formatStoryDateTime,
  formatStoryTime,
  timeAgo,
} from "@/lib/format";

function subscribe(onStoreChange: () => void) {
  const timer = window.setInterval(onStoreChange, 30_000);
  return () => window.clearInterval(timer);
}

/** Current time, bucketed per minute so the snapshot stays referentially stable. */
function getSnapshot(): number {
  return Math.floor(Date.now() / 60_000);
}

function getServerSnapshot(): null {
  return null;
}

interface TimeAgoProps {
  iso: string;
  className?: string;
  /** Append the clock time in Philippine Standard Time, e.g. "3:42 PM". */
  withTime?: boolean;
}

/**
 * Hydration-safe timestamp in Philippine time. Renders the absolute date and
 * time on the server and during hydration, then switches to "2h ago" style
 * text on the client (plus the clock time when `withTime` is set) and
 * refreshes every minute. Hovering always shows the full publication moment.
 */
export function TimeAgo({ iso, className, withTime = false }: TimeAgoProps) {
  const minute = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const full = formatStoryDateTime(iso);

  let label: string;
  if (minute === null) {
    label = full;
  } else {
    const relative = timeAgo(iso, minute * 60_000);
    label = withTime ? `${relative} · ${formatStoryTime(iso)}` : relative;
  }

  return (
    <time
      dateTime={iso}
      title={full}
      className={className}
      suppressHydrationWarning
    >
      {label}
    </time>
  );
}

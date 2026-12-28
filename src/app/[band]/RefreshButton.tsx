"use client";

import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

/** Coming back to the app after this long refreshes it on its own. */
const STALE_AFTER_MS = 60_000;

/**
 * There are no live updates (D8), and an app opened from the home screen has
 * no pull to refresh or reload button: this button reloads the page's data.
 * It also does so when the app comes back to the foreground after a while.
 * Playback and drafts are kept.
 */
export function RefreshButton() {
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const refresh = () => startRefresh(() => router.refresh());

  useEffect(() => {
    let hiddenAt = 0;
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > STALE_AFTER_MS) startRefresh(() => router.refresh());
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [router]);

  return (
    <button
      type="button"
      onClick={refresh}
      disabled={refreshing}
      aria-label="Refresh"
      title="Refresh"
      className="flex h-11 w-11 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200 disabled:opacity-60"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={`h-5 w-5 ${refreshing ? "animate-spin" : ""}`} aria-hidden>
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <path d="M21 3v6h-6" />
      </svg>
    </button>
  );
}

"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Coming back to the app after this long refreshes it on its own. */
const STALE_AFTER_MS = 60_000;

/**
 * There are no live updates (D8), and an app opened from the home screen has
 * no pull to refresh or reload button: this reloads the page's data when the
 * app comes back to the foreground after a while. Playback and drafts are kept.
 */
export function RefreshOnReturn() {
  const router = useRouter();

  useEffect(() => {
    let hiddenAt = 0;
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt > STALE_AFTER_MS) router.refresh();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [router]);

  return null;
}

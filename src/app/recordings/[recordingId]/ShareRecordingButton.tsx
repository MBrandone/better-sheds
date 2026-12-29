"use client";

import { useState } from "react";

/**
 * On a phone, opens the share sheet (WhatsApp, Messages…) with the link to this page.
 * Elsewhere, or if the phone has no share sheet, copies the link instead.
 */
export function ShareRecordingButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.href;
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ text, url });
      } catch {
        // Closed the share sheet without picking anything.
      }
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={share}
      className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm text-night-400 hover:text-night-200"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
      </svg>
      <span aria-live="polite">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}

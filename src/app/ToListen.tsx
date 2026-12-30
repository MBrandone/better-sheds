"use client";

import { useState } from "react";
import Link from "next/link";
import type { RecordingSummary } from "@/lib/store";
import { formatShortDate, formatTime } from "@/lib/format";
import { RecordingRow } from "./RecordingRow";

/** Up to this many, the recordings to listen to are a list; above, cards. */
const MAX_ROWS = 5;
/** Cards shown before "Show all": 4 rows of 3. */
const MAX_CARDS = 12;

/** The recordings I haven't listened to yet, newest first. */
export function ToListen({ recordings }: { recordings: RecordingSummary[] }) {
  const [showAll, setShowAll] = useState(false);

  if (recordings.length <= MAX_ROWS) {
    return (
      <ul className="flex flex-col gap-2">
        {recordings.map((r) => (
          <li key={r.id}>
            <RecordingRow recording={r} listened={false} showSong />
          </li>
        ))}
      </ul>
    );
  }

  const shown = showAll ? recordings : recordings.slice(0, MAX_CARDS);
  return (
    <>
      <ul className="grid grid-cols-3 gap-2">
        {shown.map((r) => (
          <li key={r.id} className="min-w-0">
            <RecordingCard recording={r} />
          </li>
        ))}
      </ul>
      {shown.length < recordings.length && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className="min-h-11 w-full rounded-xl border border-night-700 font-semibold text-night-200 hover:border-night-500"
        >
          Show all {recordings.length}
        </button>
      )}
    </>
  );
}

/** A recording to listen to, as a small card: date, song, label, duration and comments. */
function RecordingCard({ recording: r }: { recording: RecordingSummary }) {
  return (
    <Link href={`/recordings/${r.id}`} prefetch={true} className="flex h-full min-h-26 flex-col gap-1.5 rounded-xl bg-night-900 p-2.5 hover:bg-night-800">
      <span className="flex items-center gap-1.5 text-xs text-night-400">
        <span className="h-2 w-2 shrink-0 rounded-full bg-brand" aria-label="Not listened yet" role="img" />
        {formatShortDate(r.recorded_on)}
      </span>
      <span className="line-clamp-2 text-sm leading-tight font-semibold break-words">{r.song_title}</span>
      {r.label && <span className="truncate text-xs text-night-400">{r.label}</span>}
      <span className="mt-auto flex items-center justify-between gap-1 text-xs text-night-500">
        <span>{r.duration_seconds != null && formatTime(r.duration_seconds)}</span>
        {r.comment_count > 0 && (
          <span className="flex items-center gap-1">
            <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="h-3 w-3">
              <path d="M2 3a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7l-3 3v-3a2 2 0 0 1-2-2z" />
            </svg>
            {r.comment_count}
            <span className="sr-only">{r.comment_count === 1 ? "comment" : "comments"}</span>
          </span>
        )}
      </span>
    </Link>
  );
}

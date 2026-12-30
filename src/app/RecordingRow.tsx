import Link from "next/link";
import type { RecordingSummary } from "@/lib/store";
import { formatDate, formatTime } from "@/lib/format";

/** One recording in a list: date, label, uploader, duration, comment count and whether I listened (B4). */
export function RecordingRow({
  recording: r,
  listened,
  showSong = false,
}: {
  recording: RecordingSummary;
  listened: boolean;
  showSong?: boolean;
}) {
  const details = [
    r.uploader_name && `by ${r.uploader_name}`,
    r.duration_seconds != null && formatTime(r.duration_seconds),
    r.comment_count === 1 ? "1 comment" : `${r.comment_count} comments`,
  ].filter(Boolean);

  return (
    <Link
      href={`/recordings/${r.id}`}
      prefetch={true}
      className="flex min-h-14 items-center gap-3 rounded-xl bg-night-900 px-4 py-3 hover:bg-night-800"
    >
      <span
        className={`h-2.5 w-2.5 shrink-0 rounded-full ${listened ? "bg-transparent" : "bg-brand"}`}
        aria-label={listened ? "Listened" : "Not listened yet"}
        role="img"
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold">
          {showSong ? r.song_title : formatDate(r.recorded_on)}
          {r.label && <span className="font-normal text-night-400"> · {r.label}</span>}
        </span>
        <span className="truncate text-xs text-night-500">
          {[showSong && formatDate(r.recorded_on), ...details].filter(Boolean).join(" · ")}
        </span>
      </span>
      {listened && <span className="text-xs text-night-500">✓ Listened</span>}
    </Link>
  );
}

/** Newest rehearsal first; same day: last uploaded first. */
export function byNewest(a: RecordingSummary, b: RecordingSummary) {
  return b.recorded_on.localeCompare(a.recorded_on) || b.created_at.localeCompare(a.created_at);
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.js";
import type { Comment } from "@/lib/types";
import { formatTime } from "@/lib/format";
import { LISTEN_THRESHOLD, ListenCoverage } from "@/lib/listening";

type NewComment = { body: string; timestamp_seconds: number | null };

type Props = {
  /** Playable URL: a signed Supabase Storage URL in production, an object URL in the demo. */
  audioUrl: string;
  comments: Comment[];
  /** True if this person already listened to the recording on a previous visit. */
  alreadyListened: boolean;
  /** Called once, when this person has heard enough of the recording to comment on it as a whole. */
  onListened?: (heardSeconds: number) => void | Promise<void>;
  /** Throw to keep the draft and show the error's message. */
  onAddComment: (comment: NewComment) => void | Promise<void>;
};

const MARKER_COLOR = "rgba(250, 204, 21, 0.9)"; // amber-400

/**
 * Waveform player + comments for one recording.
 * - Time-anchored comments show as markers on the waveform; tap one to jump there.
 * - New comments default to "at the current position"; untick to comment on the whole take.
 * - Comments at a moment are always allowed. A comment on the whole recording unlocks
 *   only after the person has actually heard ≥ 90 % of it (seeking ahead doesn't count).
 *   The database enforces the same rule.
 */
export function RecordingReview({ audioUrl, comments, alreadyListened, onListened, onAddComment }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<ReturnType<typeof RegionsPlugin.create> | null>(null);
  const coverageRef = useRef<ListenCoverage | null>(null);
  const onListenedRef = useRef(onListened);
  useEffect(() => {
    onListenedRef.current = onListened;
  }, [onListened]);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [draft, setDraft] = useState("");
  const [anchorToTime, setAnchorToTime] = useState(true);
  const [anchorTime, setAnchorTime] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [heardPercent, setHeardPercent] = useState(0);
  const [listenedNow, setListenedNow] = useState(false);
  const canCommentWhole = alreadyListened || listenedNow;
  const isTimed = anchorToTime || !canCommentWhole;

  // Create / destroy the player when the audio changes.
  useEffect(() => {
    if (!containerRef.current) return;
    const regions = RegionsPlugin.create();
    const ws = WaveSurfer.create({
      container: containerRef.current,
      url: audioUrl,
      height: 96,
      waveColor: "#52525b",
      progressColor: "#f97316",
      cursorColor: "#fafafa",
      barWidth: 2,
      barGap: 1,
      barRadius: 2,
      normalize: true, // phone recordings are often quiet
      dragToSeek: true,
      plugins: [regions],
    });
    wsRef.current = ws;
    regionsRef.current = regions;
    setReady(false);
    setHeardPercent(0);
    setListenedNow(false);
    let listenedReported = false;

    const unsubs = [
      ws.on("ready", (d) => {
        coverageRef.current = new ListenCoverage(d);
        setDuration(d);
        setReady(true);
      }),
      ws.on("timeupdate", (t) => {
        setCurrentTime(t);
        const coverage = coverageRef.current;
        if (!coverage || !ws.isPlaying()) return;
        coverage.update(t);
        setHeardPercent(Math.floor(coverage.ratio * 100));
        if (coverage.complete && !listenedReported) {
          listenedReported = true;
          setListenedNow(true);
          void onListenedRef.current?.(coverage.heardSeconds);
        }
      }),
      // A jump in time is not listening: restart continuous tracking.
      ws.on("seeking", () => coverageRef.current?.reset()),
      ws.on("play", () => setPlaying(true)),
      ws.on("pause", () => {
        setPlaying(false);
        coverageRef.current?.reset();
      }),
      regions.on("region-clicked", (region, e) => {
        e.stopPropagation();
        ws.setTime(region.start);
        document.getElementById(`comment-${region.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }),
    ];

    return () => {
      unsubs.forEach((u) => u());
      ws.destroy();
      wsRef.current = null;
      regionsRef.current = null;
    };
  }, [audioUrl]);

  // Keep markers in sync with comments.
  useEffect(() => {
    const regions = regionsRef.current;
    if (!regions || !ready) return;
    regions.clearRegions();
    for (const c of comments) {
      if (c.timestamp_seconds == null || c.parent_id) continue;
      regions.addRegion({
        id: c.id,
        start: c.timestamp_seconds,
        color: MARKER_COLOR,
        content: (c.author_name ?? "?").slice(0, 1).toUpperCase(),
        drag: false,
        resize: false,
      });
    }
  }, [comments, ready]);

  const { timed, general } = useMemo(() => {
    const top = comments.filter((c) => !c.parent_id);
    return {
      timed: top
        .filter((c) => c.timestamp_seconds != null)
        .sort((a, b) => a.timestamp_seconds! - b.timestamp_seconds!),
      general: top.filter((c) => c.timestamp_seconds == null),
    };
  }, [comments]);

  const skip = (delta: number) => {
    const ws = wsRef.current;
    if (ws) ws.setTime(Math.min(Math.max(0, ws.getCurrentTime() + delta), duration));
  };

  // Freeze the timestamp when the user starts typing, so it doesn't drift while they write.
  const onDraftChange = (value: string) => {
    if (draft === "" && value !== "") setAnchorTime(wsRef.current?.getCurrentTime() ?? 0);
    setDraft(value);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await onAddComment({
        body,
        timestamp_seconds: isTimed ? (anchorTime ?? currentTime) : null,
      });
      setDraft("");
      setAnchorTime(null);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Your comment couldn't be saved.");
    } finally {
      setSubmitting(false);
    }
  };

  const seekTo = (t: number) => {
    wsRef.current?.setTime(t);
    void wsRef.current?.play();
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-2xl bg-zinc-900 p-4">
        <div ref={containerRef} className="w-full" />
        {!ready && <p className="py-2 text-sm text-zinc-400">Loading waveform…</p>}

        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="w-16 font-mono text-sm tabular-nums text-zinc-300">{formatTime(currentTime)}</span>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => skip(-10)} disabled={!ready} className="h-11 w-11 rounded-full bg-zinc-800 text-sm text-zinc-200 disabled:opacity-40" aria-label="Back 10 seconds">
              −10
            </button>
            <button type="button" onClick={() => wsRef.current?.playPause()} disabled={!ready} className="h-14 w-14 rounded-full bg-orange-500 text-lg font-bold text-zinc-950 disabled:opacity-40" aria-label={playing ? "Pause" : "Play"}>
              {playing ? "❚❚" : "▶"}
            </button>
            <button type="button" onClick={() => skip(10)} disabled={!ready} className="h-11 w-11 rounded-full bg-zinc-800 text-sm text-zinc-200 disabled:opacity-40" aria-label="Forward 10 seconds">
              +10
            </button>
          </div>
          <span className="w-16 text-right font-mono text-sm tabular-nums text-zinc-500">{formatTime(duration)}</span>
        </div>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-2">
        <textarea
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          placeholder="What did you hear? e.g. “Drums rush into the chorus”"
          rows={2}
          className="w-full resize-none rounded-xl border border-zinc-700 bg-zinc-900 p-3 text-zinc-100 placeholder:text-zinc-500 focus:border-orange-500 focus:outline-none"
        />
        <div className="flex items-center justify-between gap-2">
          <label className="flex items-center gap-2 text-sm text-zinc-300">
            <input
              type="checkbox"
              checked={isTimed}
              disabled={!canCommentWhole}
              onChange={(e) => setAnchorToTime(e.target.checked)}
              className="h-4 w-4 accent-orange-500 disabled:opacity-60"
              aria-label="Comment at this moment"
            />
            {isTimed ? `At ${formatTime(anchorTime ?? currentTime)}` : "Whole recording"}
          </label>
          <button type="submit" disabled={!draft.trim() || submitting} className="rounded-xl bg-orange-500 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-40">
            Comment
          </button>
        </div>
        {submitError && <p className="text-sm text-red-400">{submitError}</p>}
        {!canCommentWhole && (
          <div className="mt-1 flex flex-col gap-2 rounded-xl border border-zinc-800 p-3">
            <p className="text-sm text-zinc-400">
              🔒 Listen to the whole recording to comment on it as a whole.
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-label="Heard" aria-valuenow={heardPercent} aria-valuemin={0} aria-valuemax={100}>
              <div
                className="h-full rounded-full bg-orange-500 transition-[width]"
                style={{ width: `${Math.min(100, (heardPercent / (LISTEN_THRESHOLD * 100)) * 100)}%` }}
              />
            </div>
            <p className="text-xs text-zinc-500">
              {heardPercent}% heard · {Math.round(LISTEN_THRESHOLD * 100)}% needed · skipping ahead doesn&apos;t count
            </p>
          </div>
        )}
      </form>

      {general.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">On the whole take</h3>
          <ul className="flex flex-col gap-2">
            {general.map((c) => (
              <CommentItem key={c.id} comment={c} />
            ))}
          </ul>
        </section>
      )}

      {timed.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Moments</h3>
          <ul className="flex flex-col gap-2">
            {timed.map((c) => (
              <CommentItem key={c.id} comment={c} onSeek={() => seekTo(c.timestamp_seconds!)} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function CommentItem({ comment, onSeek }: { comment: Comment; onSeek?: () => void }) {
  return (
    <li id={`comment-${comment.id}`} className="flex gap-3 rounded-xl bg-zinc-900 p-3">
      {comment.timestamp_seconds != null && (
        <button type="button" onClick={onSeek} className="h-fit shrink-0 rounded-md bg-amber-400/15 px-2 py-1 font-mono text-xs text-amber-300">
          {formatTime(comment.timestamp_seconds)}
        </button>
      )}
      <div className="min-w-0">
        <p className="text-xs text-zinc-500">{comment.author_name ?? "Someone"}</p>
        <p className="whitespace-pre-wrap break-words text-zinc-100">{comment.body}</p>
      </div>
    </li>
  );
}

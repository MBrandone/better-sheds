"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import WaveSurfer from "wavesurfer.js";
import RegionsPlugin from "wavesurfer.js/dist/plugins/regions.js";
import type { Comment } from "@/lib/types";
import { formatPostedAt, formatTime } from "@/lib/format";
import { InstrumentIcon } from "./InstrumentIcon";

type NewComment = { body: string; timestamp_seconds: number | null; parent_id: string | null };

type Props = {
  /** Playable URL: the app's audio route. */
  audioUrl: string;
  /** Shown on the lock screen while playing. */
  title?: string;
  subtitle?: string;
  comments: Comment[];
  /** Who is using the app: they can edit and delete their own comments. */
  currentPersonId: string | null;
  /** Called once, when playback reaches the point where the recording counts as listened. */
  onListened?: (heardSeconds: number) => void | Promise<void>;
  /** These throw to keep the draft and show the error's message. */
  onAddComment: (comment: NewComment) => void | Promise<void>;
  onEditComment: (id: string, body: string) => void | Promise<void>;
  onDeleteComment: (id: string) => void | Promise<void>;
};

type CommentActions = Pick<Props, "currentPersonId" | "onAddComment" | "onEditComment" | "onDeleteComment">;

const MARKER_COLOR = "rgba(238, 244, 247, 0.9)"; // night-100
const SKIP_SECONDS = 10;

/** A recording counts as listened once playback has reached this share of it. */
const LISTENED_AT = 0.5;

/**
 * Waveform player + comments for one recording.
 * - Time-anchored comments show as markers on the waveform; tap one to jump there.
 * - New comments default to "at the current position"; untick to comment on the whole take.
 * - Comments can be replied to (one level); authors can edit or delete their own.
 * - Once playback reaches half of the recording, onListened is called.
 * - Lock-screen controls go through the Media Session API.
 */
export function RecordingReview({ audioUrl, title, subtitle, comments, onListened, ...actions }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wsRef = useRef<WaveSurfer | null>(null);
  const regionsRef = useRef<ReturnType<typeof RegionsPlugin.create> | null>(null);
  const latest = useRef({ onListened, title, subtitle });
  useEffect(() => {
    latest.current = { onListened, title, subtitle };
  }, [onListened, title, subtitle]);

  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [draft, setDraft] = useState("");
  const [isTimed, setIsTimed] = useState(true);
  const [anchorTime, setAnchorTime] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Create / destroy the player when the audio changes.
  useEffect(() => {
    if (!containerRef.current) return;
    const regions = RegionsPlugin.create();
    const ws = WaveSurfer.create({
      container: containerRef.current,
      url: audioUrl,
      height: 96,
      waveColor: "#24414f", // night-700
      progressColor: "#df3035", // brand
      cursorColor: "#eef4f7", // night-100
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
    let listenedReported = false;
    const session = "mediaSession" in navigator ? navigator.mediaSession : null;
    const seekBy = (delta: number) => ws.setTime(Math.min(Math.max(0, ws.getCurrentTime() + delta), ws.getDuration()));

    const unsubs = [
      ws.on("ready", (d) => {
        setDuration(d);
        setReady(true);
      }),
      ws.on("timeupdate", (t) => {
        setCurrentTime(t);
        const d = ws.getDuration();
        if (!listenedReported && ws.isPlaying() && d > 0 && t >= d * LISTENED_AT) {
          listenedReported = true;
          void latest.current.onListened?.(t);
        }
        if (session && d > 0) {
          try {
            session.setPositionState({ duration: d, position: Math.min(t, d), playbackRate: 1 });
          } catch {
            // Some browsers don't support position state.
          }
        }
      }),
      ws.on("play", () => {
        setPlaying(true);
        if (!session) return;
        const { title, subtitle } = latest.current;
        if (title) session.metadata = new MediaMetadata({ title, artist: subtitle ?? "" });
        session.playbackState = "playing";
      }),
      ws.on("pause", () => {
        setPlaying(false);
        if (session) session.playbackState = "paused";
      }),
      regions.on("region-clicked", (region, e) => {
        e.stopPropagation();
        ws.setTime(region.start);
        document.getElementById(`comment-${region.id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }),
    ];

    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => void ws.play()],
      ["pause", () => ws.pause()],
      ["seekbackward", (d) => seekBy(-(d.seekOffset ?? SKIP_SECONDS))],
      ["seekforward", (d) => seekBy(d.seekOffset ?? SKIP_SECONDS)],
      ["seekto", (d) => d.seekTime != null && ws.setTime(d.seekTime)],
    ];
    const setHandlers = (on: boolean) => {
      for (const [action, handler] of handlers) {
        try {
          session?.setActionHandler(action, on ? handler : null);
        } catch {
          // Unsupported action on this browser.
        }
      }
    };
    setHandlers(true);

    return () => {
      unsubs.forEach((u) => u());
      setHandlers(false);
      if (session) session.metadata = null;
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

  const { timed, general, repliesTo } = useMemo(() => {
    const top = comments.filter((c) => !c.parent_id);
    const repliesTo = new Map<string, Comment[]>();
    for (const c of comments.filter((c) => c.parent_id).sort((a, b) => a.created_at.localeCompare(b.created_at))) {
      repliesTo.set(c.parent_id!, [...(repliesTo.get(c.parent_id!) ?? []), c]);
    }
    return {
      timed: top
        .filter((c) => c.timestamp_seconds != null)
        .sort((a, b) => a.timestamp_seconds! - b.timestamp_seconds! || a.created_at.localeCompare(b.created_at)),
      general: top.filter((c) => c.timestamp_seconds == null).sort((a, b) => a.created_at.localeCompare(b.created_at)),
      repliesTo,
    };
  }, [comments]);

  const skip = (delta: number) => {
    const ws = wsRef.current;
    if (ws) ws.setTime(Math.min(Math.max(0, ws.getCurrentTime() + delta), duration));
  };

  // Freeze the timestamp when the user starts typing, so it doesn't drift while they write.
  // Emptied again, it follows the playback.
  const onDraftChange = (value: string) => {
    if (draft === "" && value !== "") setAnchorTime(wsRef.current?.getCurrentTime() ?? 0);
    if (value === "") setAnchorTime(null);
    setDraft(value);
  };

  // Left without a comment (a phone keyboard may have typed a space or a suggestion):
  // let the timestamp follow the playback again.
  const onDraftBlur = () => {
    if (draft.trim()) return;
    setDraft("");
    setAnchorTime(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await actions.onAddComment({
        body,
        timestamp_seconds: isTimed ? (anchorTime ?? currentTime) : null,
        parent_id: null,
      });
      setDraft("");
      setAnchorTime(null);
    } catch (err) {
      setSubmitError(errorMessage(err, "Your comment couldn't be saved."));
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
      <div className="rounded-2xl bg-night-900 p-4">
        <div ref={containerRef} className="w-full" />
        {!ready && <p className="py-2 text-sm text-night-400">Loading waveform…</p>}

        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="w-16 font-mono text-sm tabular-nums text-night-300">{formatTime(currentTime)}</span>
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => skip(-SKIP_SECONDS)} disabled={!ready} className="h-11 w-11 rounded-full bg-night-800 text-sm text-night-200 disabled:opacity-40" aria-label="Back 10 seconds">
              −10
            </button>
            <button type="button" onClick={() => wsRef.current?.playPause()} disabled={!ready} className="h-14 w-14 rounded-full bg-brand-gradient text-lg font-bold text-white disabled:opacity-40" aria-label={playing ? "Pause" : "Play"}>
              {/* Drawn, not "▶": iOS shows that character as an emoji. */}
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="mx-auto h-6 w-6">
                {playing ? <path d="M6 5h4v14H6zM14 5h4v14h-4z" /> : <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" />}
              </svg>
            </button>
            <button type="button" onClick={() => skip(SKIP_SECONDS)} disabled={!ready} className="h-11 w-11 rounded-full bg-night-800 text-sm text-night-200 disabled:opacity-40" aria-label="Forward 10 seconds">
              +10
            </button>
          </div>
          <span className="w-16 text-right font-mono text-sm tabular-nums text-night-500">{formatTime(duration)}</span>
        </div>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-2">
        <textarea
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onBlur={onDraftBlur}
          placeholder="What did you hear? e.g. “Drums rush into the chorus”"
          rows={2}
          maxLength={4000}
          className="w-full resize-none rounded-xl border border-night-700 bg-night-900 p-3 text-night-100 placeholder:text-night-500 focus:border-brand focus:outline-none"
        />
        <div className="flex items-center justify-between gap-2">
          <label className="flex min-h-11 items-center gap-2 text-sm text-night-300">
            <input
              type="checkbox"
              checked={isTimed}
              onChange={(e) => setIsTimed(e.target.checked)}
              className="h-5 w-5 accent-brand"
              aria-label="Comment at this moment"
            />
            {isTimed ? `At ${formatTime(anchorTime ?? currentTime)}` : "Whole recording"}
          </label>
          <button type="submit" disabled={!draft.trim() || submitting} className="min-h-11 rounded-xl bg-brand-gradient px-4 font-semibold text-white disabled:opacity-40">
            Comment
          </button>
        </div>
        {submitError && <p className="text-sm text-danger">{submitError}</p>}
      </form>

      {general.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-night-500">On the whole take</h3>
          <ul className="flex flex-col gap-2">
            {general.map((c) => (
              <CommentThread key={c.id} comment={c} replies={repliesTo.get(c.id) ?? []} {...actions} />
            ))}
          </ul>
        </section>
      )}

      {timed.length > 0 && (
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-night-500">Moments</h3>
          <ul className="flex flex-col gap-2">
            {timed.map((c) => (
              <CommentThread
                key={c.id}
                comment={c}
                replies={repliesTo.get(c.id) ?? []}
                onSeek={() => seekTo(c.timestamp_seconds!)}
                {...actions}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** A comment, its replies, and a reply box (D7). */
function CommentThread({
  comment,
  replies,
  onSeek,
  ...actions
}: { comment: Comment; replies: Comment[]; onSeek?: () => void } & CommentActions) {
  const [replying, setReplying] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    setSending(true);
    setError(null);
    try {
      await actions.onAddComment({ body: draft.trim(), timestamp_seconds: null, parent_id: comment.id });
      setDraft("");
      setReplying(false);
    } catch (err) {
      setError(errorMessage(err, "Your reply couldn't be saved."));
    } finally {
      setSending(false);
    }
  };

  return (
    <li id={`comment-${comment.id}`} className="flex flex-col gap-2 rounded-xl bg-night-900 p-3">
      <CommentBody comment={comment} onSeek={onSeek} onReply={() => setReplying(true)} {...actions} />

      {replies.length > 0 && (
        <ul className="ml-4 flex flex-col gap-2 border-l border-night-800 pl-3">
          {replies.map((r) => (
            <li key={r.id} id={`comment-${r.id}`}>
              <CommentBody comment={r} {...actions} />
            </li>
          ))}
        </ul>
      )}

      {replying && (
        <form onSubmit={sendReply} className="ml-4 flex flex-col gap-2 border-l border-night-800 pl-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={`Reply to ${comment.author_name ?? "this comment"}`}
            rows={2}
            maxLength={4000}
            autoFocus
            className="w-full resize-none rounded-lg border border-night-700 bg-night-950 p-2 text-sm text-night-100 placeholder:text-night-500 focus:border-brand focus:outline-none"
          />
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setReplying(false)} className="min-h-11 rounded-lg px-3 text-sm text-night-400 hover:text-night-200">
              Cancel
            </button>
            <button type="submit" disabled={!draft.trim() || sending} className="min-h-11 rounded-lg bg-brand-gradient px-4 text-sm font-semibold text-white disabled:opacity-40">
              Reply
            </button>
          </div>
        </form>
      )}
    </li>
  );
}

/** Author, time, text, and the actions allowed on it: reply (top-level only), edit and delete (own only) (D5, D6). */
function CommentBody({
  comment,
  onSeek,
  onReply,
  currentPersonId,
  onEditComment,
  onDeleteComment,
}: { comment: Comment; onSeek?: () => void; onReply?: () => void } & CommentActions) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.body);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const own = currentPersonId != null && comment.author_id === currentPersonId;

  const run = async (work: () => void | Promise<void>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      return true;
    } catch (err) {
      setError(errorMessage(err, fallback));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.trim() === comment.body) return setEditing(false);
    if (await run(() => onEditComment(comment.id, draft.trim()), "Your changes couldn't be saved.")) setEditing(false);
  };

  const remove = async () => {
    const question = comment.parent_id ? "Delete this reply?" : "Delete this comment and its replies?";
    if (confirm(question)) await run(() => onDeleteComment(comment.id), "This comment couldn't be deleted.");
  };

  return (
    <div className="flex gap-3">
      {comment.timestamp_seconds != null && (
        <button type="button" onClick={onSeek} className="h-fit shrink-0 rounded-md bg-brand/15 px-2 py-1 font-mono text-xs text-brand-lighter">
          {formatTime(comment.timestamp_seconds)}
        </button>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-center gap-1 text-xs text-night-500">
          {comment.author_instrument && <InstrumentIcon instrument={comment.author_instrument} className="h-4 w-4" />}
          <span className="text-night-400">{comment.author_name ?? "Someone"}</span>
          <span aria-hidden>·</span>
          <PostedAt iso={comment.created_at} />
          {comment.edited_at && <span>(edited)</span>}
        </p>

        {editing ? (
          <form onSubmit={save} className="flex flex-col gap-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={2}
              maxLength={4000}
              autoFocus
              className="w-full resize-none rounded-lg border border-night-700 bg-night-950 p-2 text-sm text-night-100 focus:border-brand focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(false)} className="min-h-11 rounded-lg px-3 text-sm text-night-400 hover:text-night-200">
                Cancel
              </button>
              <button type="submit" disabled={!draft.trim() || busy} className="min-h-11 rounded-lg bg-brand-gradient px-4 text-sm font-semibold text-white disabled:opacity-40">
                Save
              </button>
            </div>
          </form>
        ) : (
          <p className="whitespace-pre-wrap break-words text-night-100">{comment.body}</p>
        )}

        {error && <p className="text-sm text-danger">{error}</p>}

        {!editing && (onReply || own) && (
          <div className="-ml-2 flex gap-1 text-xs text-night-500">
            {onReply && (
              <button type="button" onClick={onReply} className="min-h-8 rounded px-2 hover:text-night-200">
                Reply
              </button>
            )}
            {own && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(comment.body);
                    setEditing(true);
                  }}
                  className="min-h-8 rounded px-2 hover:text-night-200"
                >
                  Edit
                </button>
                <button type="button" onClick={remove} disabled={busy} className="min-h-8 rounded px-2 hover:text-danger">
                  Delete
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// The current time, to the minute, ticking every 30 s. null while prerendering, so the page doesn't bake in a time.
const subscribeToClock = (onChange: () => void) => {
  const id = setInterval(onChange, 30_000);
  return () => clearInterval(id);
};
const currentMinute = () => Math.floor(Date.now() / 60_000) * 60_000;
const noTimeYet = () => null;

function PostedAt({ iso }: { iso: string }) {
  const now = useSyncExternalStore(subscribeToClock, currentMinute, noTimeYet);
  return <time dateTime={iso}>{now == null ? "" : formatPostedAt(iso, now)}</time>;
}

function errorMessage(err: unknown, fallback: string) {
  return err instanceof Error && err.message ? err.message : fallback;
}

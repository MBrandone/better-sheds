"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ACCEPT_ATTRIBUTE, TOO_BIG_MESSAGE } from "@/lib/audio";
import { createSong, finishUpload, startUpload, type UploadTicket } from "./actions";
import { inputClass } from "./SongFields";

export type SongOption = { id: string; title: string };
type Choice = { kind: "existing"; id: string; title: string } | { kind: "new"; title: string } | null;
type UploadState = { step: "idle" } | { step: "uploading"; percent: number } | { step: "error"; message: string };

type Props = {
  bandSlug: string;
  /** Recently used first (see songOptions.ts). */
  songs: SongOption[];
  /** The recording goes to this song: no song field. */
  fixedSong: SongOption | null;
  onCancel: () => void;
  /** True while a file is being sent, so the modal can't be closed mid-upload. */
  onBusyChange: (busy: boolean) => void;
};

/**
 * File, song (pick or create, unless fixed), date and optional label (B1–B3).
 * On success, opens the new recording.
 */
export function UploadForm({ bandSlug, songs, fixedSong, onCancel, onBusyChange }: Props) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [choice, setChoice] = useState<Choice>(fixedSong && { kind: "existing", ...fixedSong });
  // A new song is created once, before the first upload attempt, so a retry doesn't create it twice.
  const [createdSongId, setCreatedSongId] = useState<string | null>(null);
  // Once the file has reached storage, a retry only files it under the song.
  const [sent, setSent] = useState<{ file: File; ticket: UploadTicket } | null>(null);
  const [recordedOn, setRecordedOn] = useState(today);
  const [label, setLabel] = useState("");
  const [state, setState] = useState<UploadState>({ step: "idle" });
  const busy = state.step === "uploading";
  useEffect(() => onBusyChange(busy), [busy, onBusyChange]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !choice || !recordedOn) return;
    setState({ step: "uploading", percent: 0 });
    try {
      let songId = choice.kind === "existing" ? choice.id : createdSongId;
      if (!songId) {
        const created = await createSong(bandSlug, { title: choice.title });
        if (!created.ok) return setState({ step: "error", message: created.error });
        songId = created.song.id;
        setCreatedSongId(songId);
      }

      let ticket = sent?.file === file && sent.ticket.path.startsWith(`${songId}/`) ? sent.ticket : null;
      if (!ticket) {
        const started = await startUpload(bandSlug, songId, { name: file.name, type: file.type, size: file.size });
        if (!started.ok) return setState({ step: "error", message: started.error });
        await uploadFile(started.ticket.upload, file, (percent) => setState({ step: "uploading", percent }));
        ticket = started.ticket;
        setSent({ file, ticket });
      }

      const result = await finishUpload(bandSlug, {
        path: ticket.path,
        recordedOn,
        label: label.trim() || null,
        durationSeconds: await readDuration(file),
      });
      if (!result.ok) return setState({ step: "error", message: result.error });
      router.push(`/recordings/${result.recordingId}`);
    } catch (err) {
      const message = err instanceof UploadError ? err.message : "The upload failed. Check your connection and try again.";
      setState({ step: "error", message });
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-1 text-sm text-night-300">
        Recording
        <input
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          required
          disabled={busy}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-sm text-night-400 file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-night-800 file:px-4 file:py-2 file:text-night-100"
        />
        {/* iOS keeps Voice Memos out of the Files app, so the picker can't see them. */}
        {isIOS() && (
          <span className="text-xs text-night-500">
            From Voice Memos: tap ⋯ on the recording, then Save to Files, then pick it here.
          </span>
        )}
      </label>

      {!fixedSong && (
        <SongPicker
          songs={songs}
          choice={choice}
          disabled={busy || createdSongId != null}
          onChange={(c) => {
            setChoice(c);
            setCreatedSongId(null);
          }}
        />
      )}

      <label className="flex flex-col gap-1 text-sm text-night-300">
        Rehearsal date
        {/* iOS gives date inputs a fixed width and centred text: stretch them and align left like the others. */}
        <input
          type="date"
          required
          value={recordedOn}
          max={today()}
          disabled={busy}
          onChange={(e) => setRecordedOn(e.target.value)}
          className={`${inputClass} min-h-11 min-w-0 appearance-none [&::-webkit-date-and-time-value]:text-left`}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-night-300">
        <span>
          Label <span className="text-xs text-night-500">optional</span>
        </span>
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={80}
          disabled={busy}
          placeholder="e.g. new intro, slower"
          className={inputClass}
        />
      </label>

      {state.step === "uploading" && (
        <div className="flex flex-col gap-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-night-800" role="progressbar" aria-label="Upload" aria-valuenow={state.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${state.percent}%` }} />
          </div>
          <p className="text-xs text-night-500">Uploading… {state.percent}%</p>
        </div>
      )}
      {state.step === "error" && <p className="text-sm text-danger">{state.message}</p>}

      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={busy} className="min-h-11 rounded-lg px-4 text-night-400 hover:text-night-200 disabled:opacity-40">
          Cancel
        </button>
        <button
          type="submit"
          disabled={!file || !choice || !recordedOn || busy}
          className="min-h-11 rounded-xl bg-brand-gradient px-5 font-semibold text-white disabled:opacity-40"
        >
          {state.step === "error" ? "Retry" : "Upload"}
        </button>
      </div>
    </form>
  );
}

/** Search the repertoire, or create a song from what was typed. */
function SongPicker({
  songs,
  choice,
  disabled,
  onChange,
}: {
  songs: SongOption[];
  choice: Choice;
  disabled: boolean;
  onChange: (choice: Choice) => void;
}) {
  const [query, setQuery] = useState("");
  const typed = query.trim();
  const matches = useMemo(() => {
    const q = normalize(typed);
    return q ? songs.filter((s) => normalize(s.title).includes(q)) : songs;
  }, [songs, typed]);
  const exact = songs.some((s) => normalize(s.title) === normalize(typed));

  if (choice) {
    return (
      <div className="flex flex-col gap-1 text-sm text-night-300">
        Song
        <div className="flex min-h-11 items-center justify-between gap-2 rounded-lg border border-brand bg-brand/10 px-3 py-2">
          <span className="font-semibold text-night-100">
            {choice.title}
            {choice.kind === "new" && <span className="font-normal text-brand-lighter"> · new song</span>}
          </span>
          {!disabled && (
            <button type="button" onClick={() => onChange(null)} className="text-sm text-night-400 hover:text-night-200">
              Change
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1 text-sm text-night-300">
      <label htmlFor="song-search">Song</label>
      <input
        id="song-search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search or type a new song title"
        autoComplete="off"
        maxLength={120}
        className={inputClass}
      />
      <ul className="flex max-h-64 flex-col gap-1 overflow-y-auto rounded-lg border border-night-800 p-1">
        {typed && !exact && (
          <li>
            <button
              type="button"
              onClick={() => onChange({ kind: "new", title: typed })}
              className="flex min-h-11 w-full items-center rounded-md px-3 text-left text-brand-lighter hover:bg-night-800"
            >
              ＋ New song “{typed}”
            </button>
          </li>
        )}
        {matches.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => onChange({ kind: "existing", ...s })}
              className="flex min-h-11 w-full items-center rounded-md px-3 text-left text-night-100 hover:bg-night-800"
            >
              {s.title}
            </button>
          </li>
        ))}
        {matches.length === 0 && !typed && <li className="px-3 py-2 text-night-500">No songs yet. Type a title to create one.</li>}
      </ul>
    </div>
  );
}

/** Case- and accent-insensitive, for search. */
function normalize(text: string) {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Today in the phone's time zone, as YYYY-MM-DD. */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** iPhone or iPad (iPadOS reports itself as a Mac, but with touch). Only called client-side: the form renders after a tap. */
function isIOS() {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** An upload refused by storage, with a message for the user. */
class UploadError extends Error {}

/** PUT the file to storage. XHR rather than fetch, to report progress. */
function uploadFile(target: UploadTicket["upload"], file: File, onProgress: (percent: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", target.url);
    for (const [name, value] of Object.entries(target.headers)) xhr.setRequestHeader(name, value);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) resolve();
      else if (xhr.status === 413) reject(new UploadError(TOO_BIG_MESSAGE));
      else reject(new Error(`Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.send(file);
  });
}

/** Read the length of the recording in the browser, so lists can show it. */
function readDuration(file: File) {
  return new Promise<number | null>((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    const done = (value: number | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => done(Number.isFinite(audio.duration) ? Math.round(audio.duration * 100) / 100 : null);
    audio.onerror = () => done(null);
    setTimeout(() => done(null), 5000);
    audio.src = url;
  });
}

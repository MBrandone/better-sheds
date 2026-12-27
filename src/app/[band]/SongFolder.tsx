"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ACCEPT_ATTRIBUTE } from "@/lib/audio";
import { formatDate, formatTime } from "@/lib/format";

export type SongFolderData = {
  id: string;
  title: string;
  recordings: { id: string; recordedOn: string; durationSeconds: number | null; uploaderName: string | null }[];
};

/** One song of the repertoire: its recordings, newest first, and a form to add one. */
export function SongFolder({ bandSlug, song }: { bandSlug: string; song: SongFolderData }) {
  const [adding, setAdding] = useState(false);
  const count = song.recordings.length;

  return (
    <details className="group rounded-xl bg-zinc-900 open:pb-3">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="text-xl">
          <span className="group-open:hidden">📁</span>
          <span className="hidden group-open:inline">📂</span>
        </span>
        <span className="flex-1 font-semibold">{song.title}</span>
        <span className="text-sm text-zinc-500">
          {count === 0 ? "No recordings" : count === 1 ? "1 recording" : `${count} recordings`}
        </span>
      </summary>

      <div className="flex flex-col gap-2 px-3">
        {count > 0 && (
          <ul className="flex flex-col gap-1">
            {song.recordings.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/${bandSlug}/recordings/${r.id}`}
                  className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2 hover:bg-zinc-800"
                >
                  <span aria-hidden>🎧</span>
                  <span className="flex-1">Rehearsal of {formatDate(r.recordedOn)}</span>
                  <span className="text-xs text-zinc-500">
                    {[r.durationSeconds != null ? formatTime(r.durationSeconds) : null, r.uploaderName].filter(Boolean).join(" · ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {adding ? (
          <UploadForm bandSlug={bandSlug} songId={song.id} onDone={() => setAdding(false)} />
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="min-h-11 rounded-lg border border-dashed border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:border-orange-500"
          >
            ＋ Add a recording
          </button>
        )}
      </div>
    </details>
  );
}

type UploadState = { step: "idle" } | { step: "uploading"; percent: number } | { step: "error"; message: string };

function UploadForm({ bandSlug, songId, onDone }: { bandSlug: string; songId: string; onDone: () => void }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [recordedOn, setRecordedOn] = useState(today);
  const [state, setState] = useState<UploadState>({ step: "idle" });
  const busy = state.step === "uploading";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !recordedOn) return;
    setState({ step: "uploading", percent: 0 });
    try {
      const durationSeconds = await readDuration(file);
      const query = new URLSearchParams({ fileName: file.name, recordedOn });
      if (durationSeconds != null) query.set("durationSeconds", String(durationSeconds));
      const result = await uploadFile(`/${bandSlug}/songs/${songId}/recordings?${query}`, file, (percent) =>
        setState({ step: "uploading", percent }),
      );
      if (!result.ok) return setState({ step: "error", message: result.error });

      onDone();
      router.refresh();
    } catch {
      setState({ step: "error", message: "The upload failed. Check your connection and try again." });
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-lg border border-zinc-800 p-3">
      <label className="flex flex-col gap-1 text-sm text-zinc-300">
        Recording
        <input
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          required
          disabled={busy}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          className="text-sm text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-zinc-800 file:px-3 file:py-2 file:text-zinc-100"
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-zinc-300">
        Rehearsal date
        <input
          type="date"
          required
          value={recordedOn}
          max={today()}
          disabled={busy}
          onChange={(e) => setRecordedOn(e.target.value)}
          className="w-fit rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100 [color-scheme:dark] focus:border-orange-500 focus:outline-none"
        />
      </label>

      {state.step === "uploading" && (
        <div className="flex flex-col gap-1">
          <div className="h-1.5 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-label="Upload" aria-valuenow={state.percent} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-orange-500 transition-[width]" style={{ width: `${state.percent}%` }} />
          </div>
          <p className="text-xs text-zinc-500">Uploading… {state.percent}%</p>
        </div>
      )}
      {state.step === "error" && <p className="text-sm text-red-400">{state.message}</p>}

      <div className="flex items-center justify-end gap-2">
        <button type="button" onClick={onDone} disabled={busy} className="rounded-lg px-3 py-2 text-sm text-zinc-400 hover:text-zinc-200 disabled:opacity-40">
          Cancel
        </button>
        <button type="submit" disabled={!file || !recordedOn || busy} className="rounded-lg bg-orange-500 px-4 py-2 font-semibold text-zinc-950 disabled:opacity-40">
          {state.step === "error" ? "Retry" : "Upload"}
        </button>
      </div>
    </form>
  );
}

/** Today in the phone's time zone, as YYYY-MM-DD. */
function today() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** POST the file to the app. XHR rather than fetch, to report progress. */
function uploadFile(url: string, file: File, onProgress: (percent: number) => void) {
  return new Promise<{ ok: true } | { ok: false; error: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.responseType = "json";
    if (file.type) xhr.setRequestHeader("content-type", file.type);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      if (xhr.response?.ok === true || xhr.response?.ok === false) resolve(xhr.response);
      else reject(new Error(`Upload failed (${xhr.status})`));
    };
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.send(file);
  });
}

/** Read the length of the recording in the browser, so the list can show it. */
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

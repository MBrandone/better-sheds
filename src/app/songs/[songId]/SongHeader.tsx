"use client";

import { Fragment, useState } from "react";
import { archiveSong, updateSong } from "../../actions";
import { SongFields } from "../../SongFields";

type Props = { bandSlug: string; song: { id: string; title: string; notes: string | null } };

/** Title and notes of a song, with "Edit" (rename, notes) and "Archive" (A1, A2). */
export function SongHeader({ bandSlug, song }: Props) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(song.title);
  const [notes, setNotes] = useState(song.notes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const startEditing = () => {
    setTitle(song.title);
    setNotes(song.notes ?? "");
    setError(null);
    setEditing(true);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const result = await updateSong(bandSlug, song.id, { title, notes });
    setSaving(false);
    if (!result.ok) return setError(result.error);
    setEditing(false);
  };

  const archive = async () => {
    if (!confirm(`Archive “${song.title}”? It will be hidden from the song list. Its recordings are kept.`)) return;
    await archiveSong(bandSlug, song.id);
  };

  if (editing) {
    return (
      <form onSubmit={save} className="flex flex-col gap-3 rounded-xl border border-night-800 p-3">
        <SongFields title={title} notes={notes} onTitle={setTitle} onNotes={setNotes} disabled={saving} autoFocus />
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={archive} disabled={saving} className="rounded-lg px-3 py-2 text-sm text-danger hover:text-danger-light">
            Archive song
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={() => setEditing(false)} className="rounded-lg px-3 py-2 text-sm text-night-400 hover:text-night-200">
              Cancel
            </button>
            <button type="submit" disabled={!title.trim() || saving} className="rounded-lg bg-brand-gradient px-4 py-2 font-semibold text-white disabled:opacity-40">
              Save
            </button>
          </div>
        </div>
      </form>
    );
  }

  return (
    <header className="flex flex-col gap-1">
      <div className="flex items-start justify-between gap-3">
        <h1 className="text-3xl font-bold">{song.title}</h1>
        <button type="button" onClick={startEditing} className="min-h-11 shrink-0 rounded-lg px-3 text-sm text-night-400 hover:text-night-200">
          Edit
        </button>
      </div>
      {song.notes && <p className="whitespace-pre-wrap break-words text-sm text-night-400">{linkify(song.notes)}</p>}
    </header>
  );
}

/** Makes the links in the notes clickable (e.g. a lyrics link). */
function linkify(text: string) {
  return text.split(/(https?:\/\/\S+)/g).map((part, i) =>
    i % 2 === 1 ? (
      <a key={i} href={part} target="_blank" rel="noreferrer" className="text-brand-lighter underline underline-offset-2">
        {part}
      </a>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

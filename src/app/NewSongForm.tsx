"use client";

import { useState } from "react";
import { createSong } from "./actions";
import { SongFields } from "./SongFields";

/** "＋ New song" on the home page (A2). */
export function NewSongForm({ bandSlug }: { bandSlug: string }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 rounded-xl border border-dashed border-night-700 px-4 py-2 text-sm text-night-300 hover:border-brand"
      >
        ＋ New song
      </button>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const result = await createSong(bandSlug, { title, notes });
    setSaving(false);
    if (!result.ok) return setError(result.error);
    setTitle("");
    setNotes("");
    setOpen(false);
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-night-800 p-3">
      <SongFields title={title} notes={notes} onTitle={setTitle} onNotes={setNotes} disabled={saving} autoFocus />
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2 text-sm text-night-400 hover:text-night-200">
          Cancel
        </button>
        <button type="submit" disabled={!title.trim() || saving} className="rounded-lg bg-brand-gradient px-4 py-2 font-semibold text-white disabled:opacity-40">
          Add song
        </button>
      </div>
    </form>
  );
}

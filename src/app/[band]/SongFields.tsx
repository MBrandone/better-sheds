"use client";

export const inputClass =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-zinc-100 placeholder:text-zinc-500 [color-scheme:dark] focus:border-orange-500 focus:outline-none";

/** Title and notes of a song, shared by the "new song" and "edit song" forms (A1). */
export function SongFields({
  title,
  notes,
  onTitle,
  onNotes,
  disabled,
  autoFocus,
}: {
  title: string;
  notes: string;
  onTitle: (value: string) => void;
  onNotes: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <>
      <label className="flex flex-col gap-1 text-sm text-zinc-300">
        Title
        <input
          value={title}
          onChange={(e) => onTitle(e.target.value)}
          required
          maxLength={120}
          disabled={disabled}
          autoFocus={autoFocus}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-sm text-zinc-300">
        Notes <span className="text-xs text-zinc-500">Optional: key, tempo, lyrics link…</span>
        <textarea
          value={notes}
          onChange={(e) => onNotes(e.target.value)}
          rows={2}
          maxLength={2000}
          disabled={disabled}
          placeholder="e.g. A minor, 120 bpm"
          className={`${inputClass} resize-none`}
        />
      </label>
    </>
  );
}

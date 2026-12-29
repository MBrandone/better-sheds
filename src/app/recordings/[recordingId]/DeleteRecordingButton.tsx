"use client";

/** Shown only to the person who uploaded the recording (B6). */
export function DeleteRecordingButton({ action }: { action: () => Promise<void> }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm("Delete this recording and all its comments? This can't be undone.")) e.preventDefault();
      }}
      className="flex justify-center"
    >
      <button type="submit" className="min-h-11 rounded-lg px-4 text-sm text-danger hover:text-danger-light">
        Delete this recording
      </button>
    </form>
  );
}

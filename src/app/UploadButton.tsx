"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { UploadForm, type SongOption } from "./UploadForm";

type Props = {
  bandSlug: string;
  label: string;
  className: string;
} & (
  | { songs: SongOption[]; song?: never }
  /** From a song page: the recording goes to this song, there is no song field. */
  | { song: SongOption; songs?: never }
);

/** "＋ Upload" button that opens the upload form in a modal. */
export function UploadButton({ bandSlug, songs, song, label, className }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const busyRef = useRef(false);
  const [open, setOpen] = useState(false);

  const show = () => {
    setOpen(true);
    dialogRef.current?.showModal();
  };
  const close = () => {
    if (!busyRef.current) dialogRef.current?.close();
  };
  const onBusyChange = useCallback((busy: boolean) => {
    busyRef.current = busy;
  }, []);

  // After an upload, Next keeps this page mounted but hidden while it shows the
  // recording. A modal dialog left open would stay on top, invisible, and block
  // every tap on the new page: close it when the page is hidden.
  useEffect(() => {
    const dialog = dialogRef.current;
    return () => dialog?.close();
  }, []);

  return (
    <>
      <button type="button" onClick={show} className={className}>
        {label}
      </button>
      <dialog
        ref={dialogRef}
        aria-labelledby="upload-title"
        // Escape: ignored while a file is being sent.
        onCancel={(e) => {
          if (busyRef.current) e.preventDefault();
        }}
        // Unmount the form when closed, so it starts empty next time.
        onClose={() => setOpen(false)}
        // A tap on the backdrop (outside the panel) closes it.
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-night-900 p-0 text-night-100 backdrop:bg-night-950/80"
      >
        {open && (
          <div className="flex flex-col gap-5 p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 id="upload-title" className="text-xl font-bold">
                Upload a recording
              </h2>
              <button type="button" onClick={close} aria-label="Close" className="h-11 w-11 rounded-full text-xl text-night-400 hover:text-night-100">
                ×
              </button>
            </div>
            <UploadForm
              bandSlug={bandSlug}
              songs={songs ?? []}
              fixedSong={song ?? null}
              onCancel={close}
              onBusyChange={onBusyChange}
            />
          </div>
        )}
      </dialog>
    </>
  );
}

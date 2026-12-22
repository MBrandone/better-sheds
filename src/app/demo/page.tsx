"use client";

import { useState } from "react";
import { RecordingReview } from "@/components/RecordingReview";
import type { Comment } from "@/lib/types";

/**
 * Backend-free playground: pick any audio file from your phone or computer
 * and try time-anchored comments. Nothing leaves the device.
 */
export default function DemoPage() {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);

  const pickFile = (next: File | null) => {
    if (url) URL.revokeObjectURL(url);
    setFile(next);
    setUrl(next ? URL.createObjectURL(next) : null);
    setComments([]);
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Player demo</h1>
        <p className="text-sm text-zinc-400">Pick a recording to try comments. Nothing is uploaded.</p>
      </header>

      <label className="flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-zinc-700 p-4 text-zinc-300 hover:border-orange-500">
        <input type="file" accept="audio/*" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
        {file ? `🎧 ${file.name} — tap to change` : "Choose an audio file"}
      </label>

      {url && (
        <RecordingReview
          audioUrl={url}
          comments={comments}
          alreadyListened={false}
          onAddComment={({ body, timestamp_seconds }) =>
            setComments((prev) => [
              ...prev,
              {
                id: crypto.randomUUID(),
                recording_id: "demo",
                author_id: "demo-user",
                author_name: "You",
                parent_id: null,
                body,
                timestamp_seconds,
                created_at: new Date().toISOString(),
              },
            ])
          }
        />
      )}
    </main>
  );
}

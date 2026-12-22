"use client";

import { useState } from "react";
import { RecordingReview } from "@/components/RecordingReview";
import type { Comment } from "@/lib/types";

/**
 * Backend-free playground. It opens on a bundled sample song (an original,
 * generated instrumental) with a few example comments, so it works without
 * choosing a file. You can also try your own recording; nothing is uploaded.
 */

const SAMPLE = {
  name: "Sample song (demo)",
  url: "/demo/sample-song.m4a",
};

function exampleComment(
  id: string,
  author: string,
  body: string,
  timestamp_seconds: number | null,
  created_at = "2026-12-18T21:30:00.000Z",
): Comment {
  return {
    id,
    recording_id: "demo",
    author_id: author.toLowerCase(),
    author_name: author,
    parent_id: null,
    body,
    timestamp_seconds,
    created_at,
  };
}

const sampleComments = (): Comment[] => [
  exampleComment("sample-1", "Sam", "Chorus comes in a bit late. Let's count it in together.", 23),
  exampleComment("sample-2", "Jo", "Love the open hi-hats here, keep that!", 55),
  exampleComment("sample-3", "Sam", "Good energy overall, the tempo felt steady this time.", null),
];

// Explicit extensions help phones show recorder files (e.g. .m4a) in the picker.
const ACCEPT = "audio/*,.m4a,.mp3,.wav,.aac,.amr,.3gp,.3gpp,.ogg,.opus,.webm,.caf";

export default function DemoPage() {
  const [source, setSource] = useState<{ name: string; url: string; isSample: boolean }>({ ...SAMPLE, isSample: true });
  const [comments, setComments] = useState<Comment[]>(sampleComments);

  const pickFile = (file: File | null) => {
    if (!file) return;
    if (!source.isSample) URL.revokeObjectURL(source.url);
    setSource({ name: file.name, url: URL.createObjectURL(file), isSample: false });
    setComments([]);
  };

  const switchToSample = () => {
    if (!source.isSample) URL.revokeObjectURL(source.url);
    setSource({ ...SAMPLE, isSample: true });
    setComments(sampleComments());
  };

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Player demo</h1>
        <p className="text-sm text-zinc-400">
          Listening to <span className="text-zinc-200">{source.name}</span>. Comment on a moment at any time. Comment on
          the whole take after listening to it.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="cursor-pointer rounded-lg border border-zinc-700 px-3 py-2 text-zinc-300 hover:border-orange-500">
          <input
            type="file"
            accept={ACCEPT}
            className="sr-only"
            onChange={(e) => {
              pickFile(e.target.files?.[0] ?? null);
              e.target.value = "";
            }}
          />
          🎧 Use my own recording
        </label>
        {!source.isSample && (
          <button type="button" onClick={switchToSample} className="rounded-lg px-3 py-2 text-zinc-400 hover:text-zinc-200">
            Back to the sample song
          </button>
        )}
        <span className="text-xs text-zinc-500">Nothing is uploaded.</span>
      </div>

      <RecordingReview
        key={source.url}
        audioUrl={source.url}
        comments={comments}
        alreadyListened={false}
        onAddComment={({ body, timestamp_seconds }) =>
          setComments((prev) => [...prev, exampleComment(crypto.randomUUID(), "You", body, timestamp_seconds, new Date().toISOString())])
        }
      />
    </main>
  );
}

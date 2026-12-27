"use client";

import { useState } from "react";
import { RecordingReview } from "@/components/RecordingReview";
import type { Instrument } from "@/lib/instruments";
import type { Comment } from "@/lib/types";

/**
 * Backend-free playground on a bundled sample song (an original, generated
 * instrumental) with a few example comments. Nothing is saved.
 */

const SAMPLE = {
  name: "Sample song (demo)",
  url: "/demo/sample-song.m4a",
};

function exampleComment(
  id: string,
  author: string,
  instrument: Instrument | null,
  body: string,
  timestamp_seconds: number | null,
  created_at = "2026-12-18T21:30:00.000Z",
  parent_id: string | null = null,
): Comment {
  return {
    id,
    recording_id: "demo",
    author_id: author.toLowerCase(),
    author_name: author,
    author_instrument: instrument,
    parent_id,
    body,
    timestamp_seconds,
    created_at,
  };
}

const sampleComments = (): Comment[] => [
  exampleComment("sample-1", "Sam", "drums", "Chorus comes in a bit late. Let's count it in together.", 23),
  exampleComment("sample-2", "Jo", "bass", "Love the open hi-hats here, keep that!", 55),
  exampleComment("sample-3", "Sam", "drums", "Good energy overall, the tempo felt steady this time.", null),
  exampleComment("sample-4", "Jo", "bass", "Agreed, much tighter than last week.", null, "2026-12-18T22:05:00.000Z", "sample-3"),
];

export default function DemoPage() {
  const [comments, setComments] = useState<Comment[]>(sampleComments);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold">Player demo</h1>
        <p className="text-sm text-zinc-400">
          Listening to <span className="text-zinc-200">{SAMPLE.name}</span>. Comment on a moment or on the whole take at
          any time, reply to others, and edit or delete your own comments.
        </p>
      </header>

      <RecordingReview
        audioUrl={SAMPLE.url}
        title={SAMPLE.name}
        subtitle="Better Sheds demo"
        comments={comments}
        currentPersonId="you"
        onAddComment={({ body, timestamp_seconds, parent_id }) =>
          setComments((prev) => [
            ...prev,
            exampleComment(crypto.randomUUID(), "You", null, body, timestamp_seconds, new Date().toISOString(), parent_id),
          ])
        }
        onEditComment={(id, body) =>
          setComments((prev) => prev.map((c) => (c.id === id ? { ...c, body, edited_at: new Date().toISOString() } : c)))
        }
        onDeleteComment={(id) => setComments((prev) => prev.filter((c) => c.id !== id && c.parent_id !== id))}
      />
    </main>
  );
}

"use client";

import { useState } from "react";
import { RecordingReview } from "@/components/RecordingReview";
import type { Comment } from "@/lib/types";
import { addComment, markListened } from "../../actions";

type Props = {
  bandSlug: string;
  recordingId: string;
  audioUrl: string;
  initialComments: Comment[];
  alreadyListened: boolean;
};

/**
 * Saves listens and comments for one recording. New comments are added to the
 * list in place rather than by reloading the page, which would restart playback.
 */
export function RecordingDiscussion({ bandSlug, recordingId, audioUrl, initialComments, alreadyListened }: Props) {
  const [comments, setComments] = useState(initialComments);

  return (
    <RecordingReview
      audioUrl={audioUrl}
      comments={comments}
      alreadyListened={alreadyListened}
      onListened={(heardSeconds) => markListened(bandSlug, recordingId, heardSeconds)}
      onAddComment={async (input) => {
        const result = await addComment(bandSlug, recordingId, input);
        if (!result.ok) throw new Error(result.error);
        setComments((prev) => [...prev, result.comment]);
      }}
    />
  );
}

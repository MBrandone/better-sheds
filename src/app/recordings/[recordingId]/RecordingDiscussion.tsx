"use client";

import { useState } from "react";
import { RecordingReview } from "@/components/RecordingReview";
import type { Comment } from "@/lib/types";
import { addComment, deleteComment, editComment, markListened } from "../../actions";

type Props = {
  bandSlug: string;
  recordingId: string;
  audioUrl: string;
  title: string;
  subtitle: string;
  currentPersonId: string | null;
  initialComments: Comment[];
};

/**
 * Saves listens and comments for one recording. Comments are updated in place
 * rather than by reloading the page, which would restart playback. When the
 * page's data is refreshed, the band's latest comments replace them.
 */
export function RecordingDiscussion({ bandSlug, recordingId, initialComments, ...player }: Props) {
  const [comments, setComments] = useState(initialComments);
  const [shownInitial, setShownInitial] = useState(initialComments);
  if (initialComments !== shownInitial) {
    setShownInitial(initialComments);
    setComments(initialComments);
  }

  return (
    <RecordingReview
      {...player}
      comments={comments}
      onListened={(heardSeconds) => markListened(bandSlug, recordingId, heardSeconds)}
      onAddComment={async (input) => {
        const result = await addComment(bandSlug, recordingId, input);
        if (!result.ok) throw new Error(result.error);
        setComments((prev) => [...prev, result.comment]);
      }}
      onEditComment={async (id, body) => {
        const result = await editComment(bandSlug, id, body);
        if (!result.ok) throw new Error(result.error);
        setComments((prev) => prev.map((c) => (c.id === id ? result.comment : c)));
      }}
      onDeleteComment={async (id) => {
        const result = await deleteComment(bandSlug, id);
        if (!result.ok) throw new Error(result.error);
        setComments((prev) => prev.filter((c) => c.id !== id && c.parent_id !== id));
      }}
    />
  );
}

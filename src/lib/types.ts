import type { Instrument } from "@/lib/instruments";

// Hand-written for now. Once the Supabase project exists, replace with
// `npx supabase gen types typescript --project-id <id> > src/lib/database.types.ts`.

export type Band = {
  id: string;
  slug: string;
  name: string;
};

export type Person = {
  id: string;
  band_id: string;
  name: string;
  instrument: Instrument | null;
};

export type Song = {
  id: string;
  band_id: string;
  title: string;
  notes: string | null;
  archived: boolean;
  created_at: string;
};

export type Recording = {
  id: string;
  song_id: string;
  uploaded_by: string | null;
  recorded_on: string; // YYYY-MM-DD
  label: string | null;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  duration_seconds: number | null;
  created_at: string;
};

export type Comment = {
  id: string;
  recording_id: string;
  author_id: string;
  author_name?: string;
  author_instrument?: Instrument | null;
  parent_id: string | null;
  body: string;
  /** null = comment about the whole recording (and always null on replies) */
  timestamp_seconds: number | null;
  created_at: string;
  /** Set when the author edited the comment. */
  edited_at?: string | null;
};

import type { SongWithRecordings } from "@/lib/store";

/** Songs for the upload picker: recently used first (latest upload), then the others alphabetically. */
export function songOptions(songs: SongWithRecordings[]) {
  const lastUpload = (s: SongWithRecordings) =>
    s.recordings.reduce((latest, r) => (r.created_at > latest ? r.created_at : latest), "");
  return songs
    .map((s) => ({ id: s.id, title: s.title, lastUpload: lastUpload(s) }))
    .sort((a, b) => b.lastUpload.localeCompare(a.lastUpload) || a.title.localeCompare(b.title, "en", { sensitivity: "base" }))
    .map(({ id, title }) => ({ id, title }));
}

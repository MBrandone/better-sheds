/** Audio upload rules shared by the browser (file picker) and the server (validation). */

/** One song recorded on a phone is ~2–10 MB in a compressed format. */
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;

/** Kept in line with `allowed_mime_types` on the `recordings` bucket (0001_init.sql). */
export const ACCEPTED_AUDIO_TYPES = [
  "audio/mp4", // .m4a — iPhone Voice Memos, most Android recorders
  "audio/x-m4a",
  "audio/aac",
  "audio/mpeg", // .mp3
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/webm",
  "audio/amr",
  "audio/3gpp",
];

/** Phones sometimes report no type (or an odd one), so fall back on the extension. */
const TYPE_BY_EXTENSION: Record<string, string> = {
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  opus: "audio/ogg",
  webm: "audio/webm",
  amr: "audio/amr",
  "3gp": "audio/3gpp",
  "3gpp": "audio/3gpp",
};

/** Explicit extensions help phones show recorder files (e.g. .m4a) in the picker. */
export const ACCEPT_ATTRIBUTE = ["audio/*", ...Object.keys(TYPE_BY_EXTENSION).map((ext) => `.${ext}`)].join(",");

export function fileExtension(fileName: string) {
  const match = /\.([a-z0-9]+)$/i.exec(fileName);
  return match ? match[1].toLowerCase() : "";
}

/** The content type to store the file with, or null if it isn't a supported audio format. */
export function audioTypeFor(fileName: string, reportedType: string): string | null {
  if (ACCEPTED_AUDIO_TYPES.includes(reportedType)) return reportedType;
  return TYPE_BY_EXTENSION[fileExtension(fileName)] ?? null;
}

/** The file extension to store a file of this (accepted) type with: audio/x-m4a -> "m4a". */
export function extensionFor(contentType: string) {
  if (contentType === "audio/x-m4a") return "m4a";
  if (contentType === "audio/x-wav") return "wav";
  return Object.entries(TYPE_BY_EXTENSION).find(([, type]) => type === contentType)?.[0] ?? null;
}

export const TOO_BIG_MESSAGE = "This file is over 50 MB. Set the recorder to a compressed format.";

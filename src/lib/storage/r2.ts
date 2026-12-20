import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Cloudflare R2 is S3-compatible: 10 GB free storage and no egress fees,
 * which matters for an app whose main activity is streaming audio.
 *
 * The browser never sees R2 credentials. The server hands out short-lived
 * presigned URLs after checking (via Supabase RLS) that the user is in the band.
 */
const s3 = new S3Client({
  region: "auto",
  endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
  credentials: {
    accessKeyId: process.env.R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
  },
});

const BUCKET = process.env.R2_BUCKET ?? "recordings";

export const MAX_UPLOAD_BYTES = 200 * 1024 * 1024; // 200 MB ≈ 3 h of phone AAC

export const ACCEPTED_AUDIO_TYPES = [
  "audio/mp4", // .m4a — iPhone Voice Memos
  "audio/x-m4a",
  "audio/aac",
  "audio/mpeg", // .mp3
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/webm", // in-browser MediaRecorder on Android / Chrome
  "audio/amr", // some Android recorders
  "audio/3gpp",
];

/** Object key layout: <bandId>/<songId>/<recordingId>.<ext> */
export function recordingKey(bandId: string, songId: string, recordingId: string, ext: string) {
  return `${bandId}/${songId}/${recordingId}.${ext.replace(/^\./, "")}`;
}

export function presignUpload(key: string, contentType: string, expiresIn = 15 * 60) {
  return getSignedUrl(s3, new PutObjectCommand({ Bucket: BUCKET, Key: key, ContentType: contentType }), {
    expiresIn,
  });
}

export function presignDownload(key: string, expiresIn = 60 * 60) {
  return getSignedUrl(s3, new GetObjectCommand({ Bucket: BUCKET, Key: key }), { expiresIn });
}

export async function deleteObject(key: string) {
  await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

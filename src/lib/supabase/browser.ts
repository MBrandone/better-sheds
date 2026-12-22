import { createClient } from "@supabase/supabase-js";

/**
 * Browser client, used ONLY to upload a file to a signed upload URL issued by
 * the server. The publishable key alone grants nothing: the database has no
 * public policies and the audio bucket is private.
 */
export function createBrowserClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );
}

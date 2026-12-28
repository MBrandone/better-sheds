import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Without these, the app keeps its data in memory (local development only). */
export const isSupabaseConfigured = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);

// On Vercel, silently falling back to memory would lose every upload: fail loudly instead.
if (process.env.VERCEL && !isSupabaseConfigured) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY in the Vercel project's environment variables.");
}

/**
 * Server-side Supabase client using the secret key.
 *
 * There is no login in Better Sheds: the browser never reads or writes the
 * database directly. Every read/write goes through Server Components / Server
 * Actions using this client, so the database can stay closed to the public
 * (RLS enabled with no policies = anonymous access denied).
 */
export function createAdminClient() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

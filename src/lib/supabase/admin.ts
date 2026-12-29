import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Server-side Supabase client using the secret key.
 *
 * There is no login in Better Sheds: the browser never reads or writes the
 * database directly. Every read/write goes through Server Components / Server
 * Actions using this client, so the database can stay closed to the public
 * (RLS enabled with no policies = anonymous access denied).
 */
export function createAdminClient() {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY (in .env.local, or in the Vercel project's settings).");
  }
  return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

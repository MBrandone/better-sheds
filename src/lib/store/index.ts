import "server-only";
import { isSupabaseConfigured } from "@/lib/supabase/admin";
import { memoryStore } from "./memory";
import type { Store } from "./shared";
import { createSupabaseStore } from "./supabase";

export * from "./shared";

/** Supabase Postgres when it is configured, otherwise the server's memory (see shared.ts). */
export const store: Store = isSupabaseConfigured ? createSupabaseStore() : memoryStore;

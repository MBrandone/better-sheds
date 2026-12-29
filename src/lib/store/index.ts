import "server-only";
import type { Store } from "./shared";
import { createSupabaseStore } from "./supabase";

export * from "./shared";

export const store: Store = createSupabaseStore();

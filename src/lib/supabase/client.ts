import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase client, ready for when auth and the database are connected.
 * Returns null when the environment isn't configured so the app keeps running on the local store.
 */
let client: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  client = url && key ? createClient(url, key) : null;
  return client;
}

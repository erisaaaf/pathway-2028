"use client";
import { createBrowserClient } from "@supabase/ssr";

/** Browser client with the public anon key only. Used for auth flows; data goes through /api/v1. */
export function createBrowserSupabase() {
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
}

import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createPlainClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { publicEnv, serverEnv } from "@/lib/env";

/** User-scoped client: every query runs under the caller's JWT, so RLS applies. */
export async function createUserClient(): Promise<SupabaseClient> {
  const env = publicEnv();
  const store = await cookies();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Called from a Server Component: middleware refreshes the session instead.
        }
      },
    },
  });
}

/**
 * Service-role client — bypasses RLS. ONLY for background jobs, cron handlers and narrowly
 * scoped server operations after explicit authorization. Never import from client code.
 */
let admin: SupabaseClient | null = null;
export function createServiceClient(): SupabaseClient {
  if (admin) return admin;
  admin = createPlainClient(publicEnv().NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return admin;
}

export async function getSessionUser() {
  const supabase = await createUserClient();
  // getUser() validates the JWT with Supabase Auth (never trust getSession() alone server-side).
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return { supabase, user: null };
  return { supabase, user: data.user };
}

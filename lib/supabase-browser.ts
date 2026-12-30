"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let browserClient: SupabaseClient | null = null;

/**
 * Browser-safe Supabase client (uses NEXT_PUBLIC_SUPABASE_ANON_KEY only).
 * Under our RLS policies, this client is SELECT-only for the signed-in user's own rows
 * and handles Phone OTP authentication. All writes go through Next.js API routes.
 */
export function getSupabaseBrowser(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return null;
  if (browserClient) return browserClient;
  browserClient = createClient(url, anon);
  return browserClient;
}

import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase-admin";

export async function GET() {
  const supabaseReady = isSupabaseConfigured();
  return NextResponse.json({
    ok: true,
    service: "one-planet-backend",
    database: supabaseReady ? "supabase-postgresql" : "in-memory-fallback",
    auth: supabaseReady ? "supabase-auth+signed-cookie" : "scrypt+signed-cookie",
    timestamp: new Date().toISOString()
  });
}

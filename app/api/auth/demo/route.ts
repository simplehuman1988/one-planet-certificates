import { NextResponse } from "next/server";
import { DEMO_USER_ID, seedDemoAccountData } from "@/lib/supabase-admin";
import { attachSessionCookie } from "@/lib/auth-session";

export async function POST() {
  seedDemoAccountData();

  const session = {
    userId: DEMO_USER_ID,
    email: "demo@oneplanet.ae",
    fullName: "Maya Patel",
    phone: "+971 50 555 0199",
    city: "Dubai",
    role: "user" as const,
    isDemo: true
  };

  const res = NextResponse.json({ ok: true, user: session });
  attachSessionCookie(res, session);
  return res;
}

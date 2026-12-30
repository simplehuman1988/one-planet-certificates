import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth-session";
import { DEMO_USER_ID, seedDemoAccountData } from "@/lib/supabase-admin";

export async function GET(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null });
  }
  if (session.isDemo || session.userId === DEMO_USER_ID) {
    seedDemoAccountData();
  }
  return NextResponse.json({ authenticated: true, user: session });
}

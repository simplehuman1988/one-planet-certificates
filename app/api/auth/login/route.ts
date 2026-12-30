import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, getSandboxState } from "@/lib/supabase-admin";
import { attachSessionCookie, verifyPassword } from "@/lib/auth-session";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (!email || !password) {
      return NextResponse.json(
        { error: "Please enter both your email and password." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (admin && supabaseUrl && supabaseAnon) {
      const authClient = createClient(supabaseUrl, supabaseAnon, {
        auth: { persistSession: false, autoRefreshToken: false }
      });
      const { data, error } = await authClient.auth.signInWithPassword({ email, password });
      if (error || !data.user) {
        return NextResponse.json(
          { error: "Invalid email or password." },
          { status: 401 }
        );
      }

      const { data: profile } = await admin
        .from("profiles")
        .select("display_name, phone_number, city, role")
        .eq("id", data.user.id)
        .maybeSingle();

      const session = {
        userId: data.user.id,
        email: data.user.email || email,
        fullName:
          profile?.display_name ||
          (data.user.user_metadata?.full_name as string) ||
          email.split("@")[0],
        phone: profile?.phone_number || "",
        city: profile?.city || "Dubai",
        role: (profile?.role === "admin" ? "admin" : "user") as "user" | "admin",
        isDemo: false
      };

      const res = NextResponse.json({ ok: true, user: session });
      attachSessionCookie(res, session);
      return res;
    }

    // Server-side salted scrypt verification when Supabase env is not yet connected
    const sb = getSandboxState();
    const user = sb.usersByEmail.get(email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return NextResponse.json(
        { error: "Invalid email or password. Need an account? Switch to Sign Up or Try Demo." },
        { status: 401 }
      );
    }

    const session = {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      phone: user.phone,
      city: user.city,
      role: user.role,
      isDemo: false
    };

    const res = NextResponse.json({ ok: true, user: session });
    attachSessionCookie(res, session);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Login failed." },
      { status: 500 }
    );
  }
}

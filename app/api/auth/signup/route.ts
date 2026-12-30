import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin, getSandboxState } from "@/lib/supabase-admin";
import { attachSessionCookie, hashPassword } from "@/lib/auth-session";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const fullName = String(body.fullName || "").trim().slice(0, 60);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const phone = String(body.phone || "").trim().slice(0, 24);
    const city = String(body.city || "Dubai").trim().slice(0, 48);

    if (!fullName || fullName.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (!password || password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters long." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    if (admin) {
      const { data: created, error: createErr } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName, city, phone }
      });

      if (createErr || !created.user) {
        const msg = createErr?.message || "Could not create account.";
        return NextResponse.json(
          { error: msg.includes("already") ? "An account with this email already exists. Please log in." : msg },
          { status: 409 }
        );
      }

      const userId = created.user.id;
      await admin.from("profiles").upsert(
        {
          id: userId,
          display_name: fullName,
          phone_number: phone || null,
          phone_verified: Boolean(phone),
          city,
          country_code: "AE",
          updated_at: new Date().toISOString()
        },
        { onConflict: "id" }
      );

      const session = {
        userId,
        email,
        fullName,
        phone,
        city,
        role: "user" as const,
        isDemo: false
      };
      const res = NextResponse.json({ ok: true, user: session });
      attachSessionCookie(res, session);
      return res;
    }

    // Real server-side account creation with salted scrypt hashing when Supabase env is not yet connected
    const sb = getSandboxState();
    if (sb.usersByEmail.has(email)) {
      return NextResponse.json(
        { error: "An account with this email already exists. Please log in." },
        { status: 409 }
      );
    }

    const userId = "usr_" + crypto.randomBytes(8).toString("hex");
    sb.usersByEmail.set(email, {
      id: userId,
      email,
      fullName,
      phone,
      city,
      passwordHash: hashPassword(password),
      role: "user",
      createdAt: new Date().toISOString()
    });

    const session = {
      userId,
      email,
      fullName,
      phone,
      city,
      role: "user" as const,
      isDemo: false
    };
    const res = NextResponse.json({ ok: true, user: session });
    attachSessionCookie(res, session);
    return res;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sign up failed." },
      { status: 500 }
    );
  }
}

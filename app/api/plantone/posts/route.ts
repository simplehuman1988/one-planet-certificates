import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth-session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import {
  getFallbackPlantoneLikes,
  getFallbackPlantonePosts,
  type PlantoneCategory,
  type PlantonePost
} from "@/lib/plantone-store";

const ALLOWED_CATEGORIES: PlantoneCategory[] = ["nature", "tidiness", "earning", "winner"];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = (searchParams.get("category") || "all").toLowerCase();
  const limitRaw = Number(searchParams.get("limit") || "30");
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 60) : 30;
  const session = getSessionFromRequest(req);

  const admin = getSupabaseAdmin();
  if (admin) {
    let query = admin
      .from("plantone_posts")
      .select(
        "id, user_id, author_name, author_city, category, action_label, caption, photo_url, reward_badge, is_official, likes_count, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(limit);

    if (category !== "all" && ALLOWED_CATEGORIES.includes(category as PlantoneCategory)) {
      query = query.eq("category", category);
    }

    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      let likedSet = new Set<string>();
      if (session && data.length > 0) {
        const ids = data.map((p) => p.id);
        const { data: likes } = await admin
          .from("plantone_likes")
          .select("post_id")
          .eq("user_id", session.userId)
          .in("post_id", ids);
        if (Array.isArray(likes)) {
          likedSet = new Set(likes.map((l) => String(l.post_id)));
        }
      }
      const posts = data.map((p) => ({
        ...p,
        liked_by_me: likedSet.has(String(p.id))
      }));
      return NextResponse.json({ ok: true, posts });
    }
  }

  // Fallback when Supabase is not configured or migration not yet run
  const likes = getFallbackPlantoneLikes();
  const all = getFallbackPlantonePosts()
    .filter((p) => category === "all" || p.category === category)
    .slice(0, limit)
    .map((p) => ({
      ...p,
      liked_by_me: session ? likes.has(`${p.id}:${session.userId}`) : false
    }));

  return NextResponse.json({ ok: true, posts: all });
}

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Please log in or try the Demo Account to post on Plantone." },
      { status: 401 }
    );
  }

  let body: {
    category?: string;
    actionLabel?: string;
    caption?: string;
    city?: string;
    photoUrl?: string | null;
    rewardBadge?: string | null;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const rawCategory = String(body.category || "nature").toLowerCase() as PlantoneCategory;
  const category: PlantoneCategory = ALLOWED_CATEGORIES.includes(rawCategory)
    ? rawCategory
    : "nature";
  const caption = String(body.caption || "").trim();
  if (caption.length < 4 || caption.length > 400) {
    return NextResponse.json(
      { error: "Please write a short update between 4 and 400 characters." },
      { status: 400 }
    );
  }

  const actionLabel = String(body.actionLabel || "").trim().slice(0, 60);
  const authorCity = String(body.city || session.city || "Dubai").trim().slice(0, 40) || "Dubai";
  const rewardBadge = body.rewardBadge ? String(body.rewardBadge).trim().slice(0, 50) : null;

  let photoUrl: string | null = null;
  if (typeof body.photoUrl === "string" && body.photoUrl.trim()) {
    const trimmed = body.photoUrl.trim();
    if (trimmed.length <= 950_000 && (trimmed.startsWith("data:image/") || trimmed.startsWith("https://"))) {
      photoUrl = trimmed;
    }
  }

  const isOfficial = category === "winner" && session.role === "admin";
  const admin = getSupabaseAdmin();

  if (admin) {
    const { data, error } = await admin
      .from("plantone_posts")
      .insert({
        user_id: session.userId,
        author_name: session.fullName || "ONE Member",
        author_city: authorCity,
        category,
        action_label: actionLabel,
        caption,
        photo_url: photoUrl,
        reward_badge: rewardBadge,
        is_official: isOfficial,
        likes_count: 0
      })
      .select(
        "id, user_id, author_name, author_city, category, action_label, caption, photo_url, reward_badge, is_official, likes_count, created_at"
      )
      .single();

    if (!error && data) {
      return NextResponse.json({
        ok: true,
        post: { ...data, liked_by_me: false }
      });
    }
  }

  // Fallback in-memory insert
  const newPost: PlantonePost = {
    id: crypto.randomUUID(),
    user_id: session.userId,
    author_name: session.fullName || "ONE Member",
    author_city: authorCity,
    category,
    action_label: actionLabel,
    caption,
    photo_url: photoUrl,
    reward_badge: rewardBadge,
    is_official: isOfficial,
    likes_count: 0,
    created_at: new Date().toISOString(),
    liked_by_me: false
  };
  getFallbackPlantonePosts().unshift(newPost);

  return NextResponse.json({ ok: true, post: newPost });
}

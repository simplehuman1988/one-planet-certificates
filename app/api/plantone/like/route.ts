import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest } from "@/lib/auth-session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import { getFallbackPlantoneLikes, getFallbackPlantonePosts } from "@/lib/plantone-store";

export async function POST(req: NextRequest) {
  const session = getSessionFromRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Please log in or try the Demo Account to applaud posts on Plantone." },
      { status: 401 }
    );
  }

  let body: { postId?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const postId = String(body.postId || "").trim();
  if (!postId) {
    return NextResponse.json({ error: "postId is required." }, { status: 400 });
  }

  const admin = getSupabaseAdmin();
  if (admin) {
    const { data: existingLike } = await admin
      .from("plantone_likes")
      .select("post_id")
      .eq("post_id", postId)
      .eq("user_id", session.userId)
      .maybeSingle();

    const { data: post } = await admin
      .from("plantone_posts")
      .select("likes_count")
      .eq("id", postId)
      .maybeSingle();

    if (post) {
      const currentLikes = Number(post.likes_count || 0);
      if (existingLike) {
        await admin
          .from("plantone_likes")
          .delete()
          .eq("post_id", postId)
          .eq("user_id", session.userId);
        const nextCount = Math.max(0, currentLikes - 1);
        await admin.from("plantone_posts").update({ likes_count: nextCount }).eq("id", postId);
        return NextResponse.json({ ok: true, liked: false, likesCount: nextCount });
      } else {
        await admin
          .from("plantone_likes")
          .insert({ post_id: postId, user_id: session.userId });
        const nextCount = currentLikes + 1;
        await admin.from("plantone_posts").update({ likes_count: nextCount }).eq("id", postId);
        return NextResponse.json({ ok: true, liked: true, likesCount: nextCount });
      }
    }
  }

  // Fallback toggle
  const likes = getFallbackPlantoneLikes();
  const posts = getFallbackPlantonePosts();
  const target = posts.find((p) => p.id === postId);
  if (!target) {
    return NextResponse.json({ error: "Post not found." }, { status: 404 });
  }
  const key = `${postId}:${session.userId}`;
  if (likes.has(key)) {
    likes.delete(key);
    target.likes_count = Math.max(0, target.likes_count - 1);
    return NextResponse.json({ ok: true, liked: false, likesCount: target.likes_count });
  }
  likes.add(key);
  target.likes_count += 1;
  return NextResponse.json({ ok: true, liked: true, likesCount: target.likes_count });
}

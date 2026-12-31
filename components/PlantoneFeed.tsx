"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useOneApp } from "@/components/OneAppContext";
import { formatMoney } from "@/lib/localization";
import {
  PLANTONE_CATEGORIES,
  type PlantoneCategory,
  type PlantonePost
} from "@/lib/plantone-store";

function timeAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

function categoryMeta(cat: PlantoneCategory) {
  switch (cat) {
    case "nature":
      return { label: "Nature", emoji: "🌱", cls: "is-nature" };
    case "tidiness":
      return { label: "Tidiness", emoji: "✨", cls: "is-tidiness" };
    case "earning":
      return { label: "Earned Today", emoji: "💚", cls: "is-earning" };
    case "winner":
      return { label: "Daily Winner", emoji: "🏆", cls: "is-winner" };
  }
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result || ""));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

interface PlantoneFeedProps {
  compact?: boolean;
}

export default function PlantoneFeed({ compact = false }: PlantoneFeedProps) {
  const { authenticated, userName, city, locale, confirmedCents, openAuth } = useOneApp();

  const [filter, setFilter] = useState<"all" | PlantoneCategory>("all");
  const [posts, setPosts] = useState<PlantonePost[]>([]);
  const [loading, setLoading] = useState(true);

  // Composer state
  const [composerOpen, setComposerOpen] = useState(!compact);
  const [postCategory, setPostCategory] = useState<PlantoneCategory>("nature");
  const [actionLabel, setActionLabel] = useState("Planted a tree");
  const [caption, setCaption] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState("");
  const [postSuccess, setPostSuccess] = useState("");

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const limit = compact ? 4 : 30;
      const res = await fetch(
        `/api/plantone/posts?category=${encodeURIComponent(filter)}&limit=${limit}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok && Array.isArray(data.posts)) {
        setPosts(data.posts);
      }
    } catch {
      // keep existing posts
    } finally {
      setLoading(false);
    }
  }, [filter, compact]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  function handleSelectCategory(cat: PlantoneCategory) {
    setPostCategory(cat);
    if (cat === "nature") setActionLabel("Planted a tree");
    else if (cat === "tidiness") setActionLabel("Cleaned my space");
    else if (cat === "earning") setActionLabel("Completed daily ONE goal");
    else setActionLabel("Daily Golden Drop Winner");
  }

  async function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPostError("");
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoDataUrl(compressed);
    } catch {
      setPostError("Could not process image. Please choose a JPG or PNG photo.");
    }
  }

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    setPostError("");
    setPostSuccess("");

    if (!authenticated) {
      openAuth("signup");
      return;
    }

    if (caption.trim().length < 4) {
      setPostError("Write a short sentence about what you did for nature, tidiness, or earned today.");
      return;
    }

    setPosting(true);
    try {
      const rewardBadge =
        postCategory === "earning"
          ? `+1.00 AED · ${formatMoney(confirmedCents, locale)} Wallet`
          : postCategory === "winner"
            ? "Daily Drop Winner"
            : "Verified ONE Action";

      const res = await fetch("/api/plantone/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: postCategory,
          actionLabel,
          caption: caption.trim(),
          city: city || "Dubai",
          photoUrl: photoDataUrl,
          rewardBadge
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setPostError(data.error || "Could not publish your Plantone post.");
      } else if (data.post) {
        setPosts((prev) => [data.post, ...prev].slice(0, compact ? 4 : 30));
        setCaption("");
        setPhotoDataUrl(null);
        setPostSuccess("Published live to Plantone!");
        if (compact) setComposerOpen(false);
      }
    } catch {
      setPostError("Network error while posting to Plantone.");
    } finally {
      setPosting(false);
    }
  }

  async function handleToggleLike(postId: string) {
    if (!authenticated) {
      openAuth("login");
      return;
    }
    try {
      const res = await fetch("/api/plantone/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId })
      });
      const data = await res.json();
      if (res.ok) {
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, liked_by_me: Boolean(data.liked), likes_count: Number(data.likesCount) }
              : p
          )
        );
      }
    } catch {
      // ignore
    }
  }

  return (
    <div className="plantone-wrap">
      {/* Clean Filter Pills & Quick Post Trigger */}
      <div className="plantone-toolbar">
        <div className="plantone-filters" role="tablist" aria-label="Filter Plantone updates">
          {PLANTONE_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={filter === c.id}
              className={`plantone-pill ${filter === c.id ? "is-active" : ""}`}
              onClick={() => setFilter(c.id)}
            >
              <span>{c.emoji}</span> {c.label}
            </button>
          ))}
        </div>

        <div className="plantone-toolbar-actions">
          {compact && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                if (!authenticated) {
                  openAuth("signup");
                } else {
                  setComposerOpen((v) => !v);
                }
              }}
            >
              {composerOpen ? "Close Composer" : "+ Share on Plantone"}
            </button>
          )}
          {compact && (
            <Link href="/plantone" className="btn btn-outline btn-sm">
              Open Full Plantone →
            </Link>
          )}
        </div>
      </div>

      {/* Simple, Uncluttered 1-Card Composer */}
      {composerOpen && (
        <form className="plantone-composer" onSubmit={handleCreatePost}>
          <div className="plantone-composer-head">
            <div>
              <strong>Share an update on Plantone</strong>
              <p className="plantone-composer-sub">
                Tell the ONE community what you did for nature, tidiness, or what you earned today.
              </p>
            </div>
            {authenticated && (
              <span className="plantone-author-tag">
                Posting as <strong>{userName}</strong> · {city}
              </span>
            )}
          </div>

          <div className="plantone-cat-row" role="group" aria-label="Choose update type">
            {(
              [
                { id: "nature", label: "🌱 For Nature" },
                { id: "tidiness", label: "✨ For Tidiness" },
                { id: "earning", label: "💚 Earned Today" }
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`plantone-cat-btn ${postCategory === opt.id ? "is-selected" : ""}`}
                onClick={() => handleSelectCategory(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <textarea
            className="textarea plantone-textarea"
            rows={2}
            maxLength={400}
            placeholder={
              postCategory === "nature"
                ? "e.g., Planted a sapling or picked up litter at the park today..."
                : postCategory === "tidiness"
                  ? "e.g., Cleaned my study desk and gifted 5 free ONE certificates..."
                  : "e.g., Earned +1.00 AED today on ONE and entered tonight's 8:00 PM Food Drop!"
            }
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />

          <div className="plantone-composer-foot">
            <label className="btn btn-outline btn-sm" style={{ cursor: "pointer" }}>
              <input type="file" accept="image/*" hidden onChange={handlePhotoPick} />
              {photoDataUrl ? "✓ Photo attached (change)" : "📷 Add photo (optional)"}
            </label>

            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {photoDataUrl && (
                <button
                  type="button"
                  className="text-link"
                  onClick={() => setPhotoDataUrl(null)}
                >
                  Remove photo
                </button>
              )}
              <button type="submit" className="btn btn-primary btn-sm" disabled={posting}>
                {posting
                  ? "Posting..."
                  : authenticated
                    ? "Post to Plantone →"
                    : "Sign In to Post →"}
              </button>
            </div>
          </div>

          {photoDataUrl && (
            <div className="plantone-photo-preview-wrap">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photoDataUrl} alt="Upload preview" className="plantone-photo-preview" />
            </div>
          )}

          {postError && <p className="form-error">{postError}</p>}
          {postSuccess && <p className="plantone-success">{postSuccess}</p>}
        </form>
      )}

      {/* Clean Feed Grid */}
      {loading && posts.length === 0 ? (
        <div className="plantone-empty">Loading Plantone community updates...</div>
      ) : posts.length === 0 ? (
        <div className="plantone-empty">
          No updates in this category yet — be the first to share on Plantone!
        </div>
      ) : (
        <div className={`plantone-grid ${compact ? "is-compact" : ""}`}>
          {posts.map((post) => {
            const meta = categoryMeta(post.category);
            return (
              <article
                key={post.id}
                className={`plantone-card ${post.is_official ? "is-official" : ""}`}
              >
                <div className="plantone-card-top">
                  <div className="plantone-user">
                    <span className={`plantone-avatar ${meta.cls}`} aria-hidden="true">
                      {post.is_official ? "✦" : post.author_name.slice(0, 1).toUpperCase()}
                    </span>
                    <div>
                      <div className="plantone-author-line">
                        <strong>{post.author_name}</strong>
                        {post.is_official && <span className="plantone-official-badge">OFFICIAL</span>}
                      </div>
                      <span className="plantone-meta">
                        {post.author_city} · {timeAgo(post.created_at)}
                      </span>
                    </div>
                  </div>
                  <span className={`plantone-tag ${meta.cls}`}>
                    {meta.emoji} {meta.label}
                  </span>
                </div>

                {post.action_label && (
                  <div className="plantone-action-kicker">{post.action_label}</div>
                )}

                <p className="plantone-caption">{post.caption}</p>

                {post.photo_url && (
                  <div className="plantone-media">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={post.photo_url} alt={post.action_label || "Plantone eco post"} />
                  </div>
                )}

                <div className="plantone-card-foot">
                  {post.reward_badge ? (
                    <span className="plantone-reward-chip">{post.reward_badge}</span>
                  ) : (
                    <span className="plantone-reward-chip is-muted">ONE Planet</span>
                  )}

                  <button
                    type="button"
                    className={`plantone-like-btn ${post.liked_by_me ? "is-liked" : ""}`}
                    onClick={() => handleToggleLike(post.id)}
                    aria-pressed={Boolean(post.liked_by_me)}
                  >
                    <span>👏</span>
                    <span className="tnum">{post.likes_count}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

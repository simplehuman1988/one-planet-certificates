export type PlantoneCategory = "nature" | "tidiness" | "earning" | "winner";

export interface PlantonePost {
  id: string;
  user_id: string;
  author_name: string;
  author_city: string;
  category: PlantoneCategory;
  action_label: string;
  caption: string;
  photo_url?: string | null;
  reward_badge?: string | null;
  is_official: boolean;
  likes_count: number;
  created_at: string;
  liked_by_me?: boolean;
}

export const PLANTONE_CATEGORIES: {
  id: "all" | PlantoneCategory;
  label: string;
  emoji: string;
}[] = [
  { id: "all", label: "All Updates", emoji: "✦" },
  { id: "nature", label: "Nature", emoji: "🌱" },
  { id: "tidiness", label: "Tidiness", emoji: "✨" },
  { id: "earning", label: "Earned Today", emoji: "💚" },
  { id: "winner", label: "Daily Winners", emoji: "🏆" }
];

const globalForPlantone = globalThis as unknown as {
  __plantoneFallbackPosts?: PlantonePost[];
  __plantoneFallbackLikes?: Set<string>;
};

export function getFallbackPlantonePosts(): PlantonePost[] {
  if (!globalForPlantone.__plantoneFallbackPosts) {
    const now = Date.now();
    globalForPlantone.__plantoneFallbackPosts = [
      {
        id: "11111111-1111-4111-8111-111111111101",
        user_id: "plantone-official",
        author_name: "ONE × Plantone",
        author_city: "Dubai",
        category: "winner",
        action_label: "Daily 8:00 PM Golden Drop",
        caption:
          "Congrats to Sara A. in Dubai! Today's verified Daily Golden Drop winner claimed a 100% OFF (50 AED) local healthy meal voucher via ONE.",
        photo_url: null,
        reward_badge: "Won 50 AED Food Voucher",
        is_official: true,
        likes_count: 24,
        created_at: new Date(now - 25 * 60 * 1000).toISOString()
      },
      {
        id: "11111111-1111-4111-8111-111111111102",
        user_id: "demo-maya-patel",
        author_name: "Maya Patel",
        author_city: "Dubai",
        category: "tidiness",
        action_label: "Cleaned my desk",
        caption:
          "Cleared and organized my entire study desk before work and gifted 5 free ONE certificates to my teammates to pass the habit forward.",
        photo_url: null,
        reward_badge: "+1.00 AED Earned Today",
        is_official: false,
        likes_count: 18,
        created_at: new Date(now - 2 * 60 * 60 * 1000).toISOString()
      },
      {
        id: "11111111-1111-4111-8111-111111111103",
        user_id: "community-omar",
        author_name: "Omar Al-Mansoori",
        author_city: "Abu Dhabi",
        category: "nature",
        action_label: "Planted a tree",
        caption:
          "Planted two native Ghaf saplings along our neighborhood walkway this morning. Small daily actions add up for ONE Planet.",
        photo_url: null,
        reward_badge: "5 Free Certificates Gifted",
        is_official: false,
        likes_count: 31,
        created_at: new Date(now - 5 * 60 * 60 * 1000).toISOString()
      },
      {
        id: "11111111-1111-4111-8111-111111111104",
        user_id: "community-priya",
        author_name: "Priya Nair",
        author_city: "Sharjah",
        category: "earning",
        action_label: "7 / 7 Verified Daily Videos",
        caption:
          "Finished my 7 daily verified eco-brand videos and crossed 18.00 AED confirmed in my ONE Wallet—almost at my Day 20 local vendor micro-voucher!",
        photo_url: null,
        reward_badge: "+1.00 AED · 18.00 AED Total",
        is_official: false,
        likes_count: 14,
        created_at: new Date(now - 7 * 60 * 60 * 1000).toISOString()
      }
    ];
  }
  return globalForPlantone.__plantoneFallbackPosts;
}

export function getFallbackPlantoneLikes(): Set<string> {
  if (!globalForPlantone.__plantoneFallbackLikes) {
    globalForPlantone.__plantoneFallbackLikes = new Set<string>();
  }
  return globalForPlantone.__plantoneFallbackLikes;
}

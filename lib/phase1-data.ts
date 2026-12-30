export interface VerifiedVendor {
  id: string;
  name: string;
  category: "Sustainable Products" | "ESG Services" | "Eco-Certifications" | "Local Food Partners";
  city: string;
  description: string;
  priceDisplay: string;
  acceptsZeroFeeCredit: boolean;
  tradeLicenseNo: string;
  outboundUrl: string;
  ctaLabel: string;
}

export interface RelaxationVideo {
  id: string;
  index: number;
  title: string;
  brandName: string;
  brandHandle: string;
  city: string;
  durationSec: number;
  ambientTheme: "sky" | "forest" | "desert" | "ocean";
  tagline: string;
  ctaType: "follow" | "offer" | "poll";
  followUrl?: string;
  offerLabel?: string;
  offerUrl?: string;
  pollQuestion?: string;
  pollOptions?: [string, string];
}

export const PHASE1_B2B_PACKAGES = [
  {
    id: "trial_1m_30s",
    name: "1-Month Trial",
    duration: "30s",
    priceAed: 650,
    guaranteedViews: 2047,
    badge: "Starter",
    highlight: "Test 100% full-view completion with UAE residents."
  },
  {
    id: "standard_annual_30s",
    name: "Standard Annual",
    duration: "30s",
    priceAed: 7500,
    guaranteedViews: 23625,
    badge: "Popular",
    highlight: "Year-round verified brand impressions + Follow/Offer card."
  },
  {
    id: "pro_annual_1m",
    name: "Pro Annual",
    duration: "1 min",
    priceAed: 10800,
    guaranteedViews: 34020,
    badge: "Best Value",
    highlight: "1-minute storytelling + interactive micro-poll & Verified Directory listing."
  },
  {
    id: "premium_annual_2m",
    name: "Premium Annual",
    duration: "2 min",
    priceAed: 14400,
    guaranteedViews: 45360,
    badge: "Flagship",
    highlight: "Maximum guaranteed full views + priority UAE Daily Drop co-sponsorship."
  }
] as const;

export const VERIFIED_VENDORS: VerifiedVendor[] = [
  {
    id: "vnd-green-bowl",
    name: "Green Bowl Kitchen UAE",
    category: "Local Food Partners",
    city: "Dubai",
    description: "Plant-forward seasonal bowls with 100% home-compostable packaging across Dubai.",
    priceDisplay: "From 38 AED / meal",
    acceptsZeroFeeCredit: true,
    tradeLicenseNo: "DED-948210",
    outboundUrl: "https://wa.me/971500000001?text=Hi%20Green%20Bowl%20from%20ONE",
    ctaLabel: "Order / Request Quote on WhatsApp"
  },
  {
    id: "vnd-bamboo-craft",
    name: "Emirates Zero-Waste Goods",
    category: "Sustainable Products",
    city: "Dubai",
    description: "Plastic-free bamboo kitchenware, refillable home essentials, and plantable stationery.",
    priceDisplay: "From 25 AED",
    acceptsZeroFeeCredit: true,
    tradeLicenseNo: "DED-812445",
    outboundUrl: "https://wa.me/971500000002?text=Hi%20Emirates%20Zero-Waste%20from%20ONE",
    ctaLabel: "Visit Website / Request Quote on WhatsApp"
  },
  {
    id: "vnd-gulf-esg",
    name: "Gulf Carbon & ESG Advisory",
    category: "ESG Services",
    city: "Abu Dhabi",
    description: "Scope 1–3 carbon footprint audits, UAE Net Zero 2050 roadmaps, and corporate ESG reporting.",
    priceDisplay: "From 2,500 AED / audit",
    acceptsZeroFeeCredit: false,
    tradeLicenseNo: "ADGM-44109",
    outboundUrl: "https://wa.me/971500000003?text=ESG%20Inquiry%20from%20ONE",
    ctaLabel: "Request Quote on WhatsApp"
  },
  {
    id: "vnd-iso-green",
    name: "Desert Leaf Eco-Certifications",
    category: "Eco-Certifications",
    city: "Dubai",
    description: "ISO 14001 & Green Key sustainability certification prep for UAE hospitality and SMEs.",
    priceDisplay: "From 1,800 AED",
    acceptsZeroFeeCredit: false,
    tradeLicenseNo: "DMCC-77231",
    outboundUrl: "https://wa.me/971500000004?text=Eco%20Certification%20Inquiry%20from%20ONE",
    ctaLabel: "Visit Website / Request Quote on WhatsApp"
  },
  {
    id: "vnd-wild-moon",
    name: "Oasis Organic Roasters & Cafe",
    category: "Local Food Partners",
    city: "Abu Dhabi",
    description: "Direct-trade organic coffee, cold-pressed juices, and zero-waste pastry boxes.",
    priceDisplay: "From 22 AED",
    acceptsZeroFeeCredit: true,
    tradeLicenseNo: "ADDED-663120",
    outboundUrl: "https://wa.me/971500000005?text=Hi%20Oasis%20Organic%20from%20ONE",
    ctaLabel: "Visit Website / Request Quote on WhatsApp"
  },
  {
    id: "vnd-sharjah-solar",
    name: "Sharjah Solar & Refill Co.",
    category: "Sustainable Products",
    city: "Sharjah",
    description: "Solar garden lanterns, reusable stainless tumblers, and community detergent refill stations.",
    priceDisplay: "From 35 AED",
    acceptsZeroFeeCredit: true,
    tradeLicenseNo: "SEDD-519082",
    outboundUrl: "https://wa.me/971500000006?text=Hi%20Sharjah%20Solar%20from%20ONE",
    ctaLabel: "Visit Website / Request Quote on WhatsApp"
  }
];

export const RELAXATION_VIDEOS: RelaxationVideo[] = [
  {
    id: "vid-1",
    index: 1,
    title: "Morning Mangroves of Abu Dhabi",
    brandName: "Green Bowl Kitchen UAE",
    brandHandle: "@greenbowl.uae",
    city: "Dubai",
    durationSec: 12,
    ambientTheme: "forest",
    tagline: "Breathe deeply while coastal mangroves absorb 4x more carbon than land forests.",
    ctaType: "follow",
    followUrl: "https://instagram.com"
  },
  {
    id: "vid-2",
    index: 2,
    title: "Plastic-Free Home Rituals",
    brandName: "Emirates Zero-Waste Goods",
    brandHandle: "@emirateszerowaste",
    city: "Dubai",
    durationSec: 12,
    ambientTheme: "sky",
    tagline: "Simple refill swaps that keep 300+ single-use bottles out of UAE landfills each year.",
    ctaType: "offer",
    offerLabel: "60 AED 0-Fee Credit Accepted",
    offerUrl: "/directory"
  },
  {
    id: "vid-3",
    index: 3,
    title: "Quiet Desert Sunrise & Solar Calm",
    brandName: "Sharjah Solar & Refill Co.",
    brandHandle: "@sharjahsolar",
    city: "Sharjah",
    durationSec: 12,
    ambientTheme: "desert",
    tagline: "Clean sunlight powering neighborhood refill hubs across the Northern Emirates.",
    ctaType: "poll",
    pollQuestion: "Which eco-habit is easiest for you daily?",
    pollOptions: ["Reusable bottle & bag", "5-min desk / street tidy"]
  },
  {
    id: "vid-4",
    index: 4,
    title: "Ocean Breeze & Coral Restoration",
    brandName: "Oasis Organic Roasters",
    brandHandle: "@oasisorganic.ae",
    city: "Abu Dhabi",
    durationSec: 12,
    ambientTheme: "ocean",
    tagline: "Slow down for 12 seconds — every verified view funds community coastal cleanups.",
    ctaType: "follow",
    followUrl: "https://instagram.com"
  },
  {
    id: "vid-5",
    index: 5,
    title: "Urban Greening & Shade Trees",
    brandName: "Desert Leaf Eco-Certifications",
    brandHandle: "@desertleaf.esg",
    city: "Dubai",
    durationSec: 12,
    ambientTheme: "forest",
    tagline: "Native Ghaf trees cool city streets by up to 5°C with minimal water.",
    ctaType: "poll",
    pollQuestion: "Where should ONE host its next UAE cleanup?",
    pollOptions: ["Jumeirah Beach", "Al Qudra / Desert Park"]
  },
  {
    id: "vid-6",
    index: 6,
    title: "Zero-Waste Coffee & Local Craft",
    brandName: "Oasis Organic Roasters",
    brandHandle: "@oasisorganic.ae",
    city: "Abu Dhabi",
    durationSec: 12,
    ambientTheme: "desert",
    tagline: "Composted coffee grounds nourishing urban herb gardens in Abu Dhabi.",
    ctaType: "offer",
    offerLabel: "View Verified Vendor Offer",
    offerUrl: "/directory"
  },
  {
    id: "vid-7",
    index: 7,
    title: "ONE Planet · Daily Gratitude Pause",
    brandName: "ONE Community Sponsors",
    brandHandle: "@oneofus.planet",
    city: "Dubai",
    durationSec: 12,
    ambientTheme: "sky",
    tagline: "Final video of your 7/7 daily goal — unlocking 1.00 AED & 5 free certificates.",
    ctaType: "follow",
    followUrl: "https://linkedin.com"
  }
];

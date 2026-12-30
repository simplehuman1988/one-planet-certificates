export interface LocaleConfig {
  countryCode: string;
  countryName: string;
  currency: string;
  symbol: string;
  dailyRewardCents: number; // minor units (fils/cents)
  minWithdrawalCents: number;
  microMilestoneMinCents: number;
  microMilestoneMaxCents: number;
  goldenDropCapCents: number;
  defaultCity: string;
  cities: string[];
  timezone: string;
  drawHourLocal: number; // 20 = 8:00 PM
}

export const LOCALE_MAP: Record<string, LocaleConfig> = {
  AE: {
    countryCode: "AE",
    countryName: "United Arab Emirates",
    currency: "AED",
    symbol: "AED",
    dailyRewardCents: 100, // 1.00 AED / day
    minWithdrawalCents: 6000, // 60.00 AED
    microMilestoneMinCents: 1500, // 15 AED (Day 15)
    microMilestoneMaxCents: 2000, // 20 AED (Day 20)
    goldenDropCapCents: 5000, // up to 50 AED
    defaultCity: "Dubai",
    cities: ["Dubai", "Abu Dhabi", "Sharjah", "Ajman", "Ras Al Khaimah", "Al Ain"],
    timezone: "Asia/Dubai",
    drawHourLocal: 20
  },
  US: {
    countryCode: "US",
    countryName: "United States",
    currency: "USD",
    symbol: "$",
    dailyRewardCents: 30,
    minWithdrawalCents: 1800,
    microMilestoneMinCents: 450,
    microMilestoneMaxCents: 600,
    goldenDropCapCents: 1500,
    defaultCity: "New York",
    cities: ["New York", "Los Angeles", "San Francisco", "Chicago", "Austin"],
    timezone: "America/New_York",
    drawHourLocal: 20
  },
  IN: {
    countryCode: "IN",
    countryName: "India",
    currency: "INR",
    symbol: "₹",
    dailyRewardCents: 2500,
    minWithdrawalCents: 150000,
    microMilestoneMinCents: 37500,
    microMilestoneMaxCents: 50000,
    goldenDropCapCents: 120000,
    defaultCity: "Mumbai",
    cities: ["Mumbai", "Bengaluru", "Delhi NCR", "Hyderabad", "Kochi"],
    timezone: "Asia/Kolkata",
    drawHourLocal: 20
  },
  GB: {
    countryCode: "GB",
    countryName: "United Kingdom",
    currency: "GBP",
    symbol: "£",
    dailyRewardCents: 25,
    minWithdrawalCents: 1500,
    microMilestoneMinCents: 375,
    microMilestoneMaxCents: 500,
    goldenDropCapCents: 1200,
    defaultCity: "London",
    cities: ["London", "Manchester", "Birmingham", "Edinburgh"],
    timezone: "Europe/London",
    drawHourLocal: 20
  }
};

export function getLocaleConfig(countryCode?: string): LocaleConfig {
  const code = String(countryCode || "AE").toUpperCase();
  return LOCALE_MAP[code] || LOCALE_MAP.AE;
}

export function formatMoney(cents: number, locale: LocaleConfig = LOCALE_MAP.AE): string {
  const value = (Number(cents || 0) / 100).toFixed(2);
  if (locale.currency === "AED") {
    return `${value} AED`;
  }
  return `${locale.symbol}${value}`;
}

export function formatWholeMoney(cents: number, locale: LocaleConfig = LOCALE_MAP.AE): string {
  const value = Math.round(Number(cents || 0) / 100);
  if (locale.currency === "AED") {
    return `${value} AED`;
  }
  return `${locale.symbol}${value}`;
}

export const B2B_PACKAGES = [
  {
    id: "trial_1m_30s",
    name: "1-Month Trial",
    duration: "30s video",
    priceAed: 650,
    guaranteedViews: 2047,
    badge: "Starter",
    highlight: "Test verified full-completion views in 1 UAE city."
  },
  {
    id: "standard_annual_30s",
    name: "Standard Annual",
    duration: "30s video",
    priceAed: 7500,
    guaranteedViews: 23625,
    badge: "Popular",
    highlight: "Year-round eco-conscious reach with 100% full-view guarantee."
  },
  {
    id: "pro_annual_1m",
    name: "Pro Annual",
    duration: "1-min video",
    priceAed: 10800,
    guaranteedViews: 34020,
    badge: "Best Value",
    highlight: "Deep storytelling + interactive poll & Verified Directory listing."
  },
  {
    id: "premium_annual_2m",
    name: "Premium Annual",
    duration: "2-min video",
    priceAed: 14400,
    guaranteedViews: 45360,
    badge: "Flagship",
    highlight: "Maximum guaranteed full views + priority UAE sponsorship slots."
  }
] as const;

export const RECENT_UAE_WINNERS = [
  { name: "Fatima A.", city: "Dubai", vendor: "Talabat · Green Bowl Kitchen", value: "50 AED", ago: "Yesterday · 8:00 PM" },
  { name: "Omar K.", city: "Abu Dhabi", vendor: "Deliveroo · Al Safadi Express", value: "50 AED", ago: "2 days ago · 8:00 PM" },
  { name: "Priya M.", city: "Sharjah", vendor: "Noon Food · Spice Route", value: "50 AED", ago: "3 days ago · 8:00 PM" },
  { name: "Zaid R.", city: "Dubai", vendor: "Careem Food · Wild & The Moon", value: "50 AED", ago: "4 days ago · 8:00 PM" }
];

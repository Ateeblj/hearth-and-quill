/**
 * File-backed admin data used when MongoDB is unavailable (local/dev/demo).
 * Categories, coupons, settings, reviews, and contact messages persist across reloads.
 */
import { promises as fs } from "fs";
import path from "path";

const STORE_PATH = path.join(process.cwd(), ".admin-local.json");

export type LocalCategory = {
  slug: string;
  name: string;
  order: number;
  featured: boolean;
};

export type LocalCoupon = {
  code: string;
  type: "percent" | "fixed";
  value: number;
  minSpend: number;
  used: number;
  maxUses: number;
  active: boolean;
};

export type LocalReview = {
  id: string;
  bookTitle: string;
  author: string;
  rating: number;
  text: string;
  status: "Pending" | "Approved" | "Hidden";
};

export type LocalMessage = {
  id: string;
  kind: string;
  from: string;
  subject: string;
  date: string;
  status: "new" | "replied" | "archived";
};

export type LocalSettings = {
  announcement: string;
  freeShipping: string;
  codFee: string;
};

type Store = {
  categories: LocalCategory[];
  coupons: LocalCoupon[];
  reviews: LocalReview[];
  messages: LocalMessage[];
  settings: LocalSettings;
};

const defaultStore = (): Store => ({
  categories: [],
  coupons: [],
  reviews: [],
  messages: [],
  settings: {
    announcement: "Free delivery on orders over Rs. 3,000 · Dispatched within 24 hours",
    freeShipping: "3000",
    codFee: "0",
  },
});

async function readStore(): Promise<Store> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<Store>;
    const base = defaultStore();
    return {
      categories: Array.isArray(parsed.categories) ? parsed.categories : base.categories,
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : base.coupons,
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : base.reviews,
      messages: Array.isArray(parsed.messages) ? parsed.messages : base.messages,
      settings: { ...base.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return defaultStore();
  }
}

async function writeStore(store: Store): Promise<void> {
  try {
    await fs.writeFile(STORE_PATH, JSON.stringify(store, null, 2), "utf8");
  } catch (e) {
    console.warn("[admin-local-store] write failed", e);
  }
}

export async function localListCategories(): Promise<LocalCategory[]> {
  return (await readStore()).categories;
}

export async function localSaveCategories(categories: LocalCategory[]): Promise<void> {
  const s = await readStore();
  s.categories = categories;
  await writeStore(s);
}

export async function localUpsertCategory(cat: LocalCategory): Promise<LocalCategory[]> {
  const s = await readStore();
  const i = s.categories.findIndex((c) => c.slug === cat.slug);
  if (i >= 0) s.categories[i] = cat;
  else s.categories.push(cat);
  await writeStore(s);
  return s.categories;
}

export async function localToggleCategoryFeatured(slug: string): Promise<LocalCategory[] | null> {
  const s = await readStore();
  const cat = s.categories.find((c) => c.slug === slug);
  if (!cat) return null;
  cat.featured = !cat.featured;
  await writeStore(s);
  return s.categories;
}

export async function localDeleteCategory(slug: string): Promise<LocalCategory[]> {
  const s = await readStore();
  s.categories = s.categories.filter((c) => c.slug !== slug);
  await writeStore(s);
  return s.categories;
}

export async function localListCoupons(): Promise<LocalCoupon[]> {
  return (await readStore()).coupons;
}

export async function localSaveCoupons(coupons: LocalCoupon[]): Promise<void> {
  const s = await readStore();
  s.coupons = coupons;
  await writeStore(s);
}

export async function localUpsertCoupon(coupon: LocalCoupon): Promise<LocalCoupon[]> {
  const s = await readStore();
  const i = s.coupons.findIndex((c) => c.code === coupon.code);
  if (i >= 0) s.coupons[i] = coupon;
  else s.coupons.unshift(coupon);
  await writeStore(s);
  return s.coupons;
}

export async function localToggleCoupon(code: string): Promise<LocalCoupon[] | null> {
  const s = await readStore();
  const c = s.coupons.find((x) => x.code.toUpperCase() === code.toUpperCase());
  if (!c) return null;
  c.active = !c.active;
  await writeStore(s);
  return s.coupons;
}

export async function localDeleteCoupon(code: string): Promise<LocalCoupon[]> {
  const s = await readStore();
  s.coupons = s.coupons.filter((c) => c.code.toUpperCase() !== code.toUpperCase());
  await writeStore(s);
  return s.coupons;
}

export async function localListReviews(): Promise<LocalReview[]> {
  return (await readStore()).reviews;
}

export async function localSaveReviews(reviews: LocalReview[]): Promise<void> {
  const s = await readStore();
  s.reviews = reviews;
  await writeStore(s);
}

export async function localUpdateReviewStatus(
  id: string,
  status: "Pending" | "Approved" | "Hidden",
): Promise<LocalReview[] | null> {
  const s = await readStore();
  const r = s.reviews.find((x) => x.id === id);
  if (!r) return null;
  r.status = status;
  await writeStore(s);
  return s.reviews;
}

export async function localDeleteReview(id: string): Promise<LocalReview[]> {
  const s = await readStore();
  s.reviews = s.reviews.filter((r) => r.id !== id);
  await writeStore(s);
  return s.reviews;
}

export async function localListMessages(): Promise<LocalMessage[]> {
  return (await readStore()).messages;
}

export async function localUpdateMessageStatus(
  id: string,
  status: "new" | "replied" | "archived",
): Promise<LocalMessage[] | null> {
  const s = await readStore();
  const m = s.messages.find((x) => x.id === id);
  if (!m) return null;
  m.status = status;
  await writeStore(s);
  return s.messages;
}

export async function localDeleteMessage(id: string): Promise<LocalMessage[]> {
  const s = await readStore();
  s.messages = s.messages.filter((m) => m.id !== id);
  await writeStore(s);
  return s.messages;
}

export async function localGetSettings(): Promise<LocalSettings> {
  return (await readStore()).settings;
}

export async function localSaveSettings(patch: Partial<LocalSettings>): Promise<LocalSettings> {
  const s = await readStore();
  s.settings = { ...s.settings, ...patch };
  await writeStore(s);
  return s.settings;
}

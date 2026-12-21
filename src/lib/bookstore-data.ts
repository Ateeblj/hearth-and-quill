export type BookTone = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type BookFormat = "paperback" | "hardcover";
export type Availability = "in-stock" | "pre-order" | "out-of-stock";

export type CategoryModel = {
  name: string;
  slug: string;
  tagline: string;
  description: string;
  seoIntro: string;
  featured: boolean;
  order: number;
  count: number;
  tones: BookTone[];
  subcategories: string[];
  relatedSlugs: string[];
  hasCollage?: boolean;
};

export type BookItem = {
  _id: string;
  slug: string;
  title: string;
  author: string;
  isbn: string;
  price: number;
  compareAtPrice?: number;
  tone: BookTone;
  category: string;
  subcategory: string;
  blurb: string;
  rating: number;
  stock: number;
  language: string;
  formats: BookFormat[];
  availability: Availability;
  createdAt: string;
  sold: number;
  badge?: "sale" | "new" | "bestseller";
  isEditorPick?: boolean;
  isPopular?: boolean;
  coverImage?: string;
};

import { FREE_SHIPPING_OVER, formatPrice, PAGE_SIZE, LANGUAGES } from "@/lib/constants";
import { getCatalog } from "@/components/books/catalog";
import { rawBookBySlug } from "@/components/home/data";
export { FREE_SHIPPING_OVER, formatPrice, PAGE_SIZE, LANGUAGES };

export const POPULAR_SEARCHES = [
  "The Kite Runner",
  "Khaled Hosseini",
  "Historical",
  "9780785932796",
  "Nature Writing",
  "Dune",
];


const CATEGORY_COPY: CategoryModel[] = [
  {
    name: "Literary Fiction",
    slug: "literary-fiction",
    tagline: "Quiet novels that stay with you long after the last page",
    description:
      "Character-driven novels chosen for their prose, restraint and staying power — from debuts to translated modern classics.",
    seoIntro:
      "Our Literary Fiction shelves bring together contemporary novels, small-press discoveries and enduring twentieth-century works. Every edition is stocked in sewn paperback or clothbound hardcover, selected by our booksellers for readers who savour language and interiority.",
    featured: true,
    order: 1,
    count: 412,
    tones: [2, 4, 1, 5],
    subcategories: ["Contemporary", "Translated", "Short Stories", "Debuts", "Modern Classics"],
    relatedSlugs: ["essays", "poetry", "historical"],
    hasCollage: true,
  },
  {
    name: "Mystery & Crime",
    slug: "mystery",
    tagline: "Fog, footsteps, and a locked study",
    description:
      "Atmospheric detective fiction, classic whodunits and slow-burn noir set in harbour towns, old estates and winter cities.",
    seoIntro:
      "From golden-age puzzle mysteries to contemporary literary noir, our Mystery & Crime collection favours atmosphere and sharp plotting over cheap shocks.",
    featured: true,
    order: 2,
    count: 238,
    tones: [3, 1, 6, 8],
    subcategories: ["Classic Detective", "Coastal Noir", "Locked Room", "Espionage"],
    relatedSlugs: ["historical", "literary-fiction", "travel"],
    hasCollage: true,
  },
  {
    name: "Historical",
    slug: "historical",
    tagline: "Other centuries, vividly lived",
    description:
      "Deeply researched fiction and narrative history spanning 18th-century Lisbon, gilded-age Paris and maritime trade routes.",
    seoIntro:
      "Explore richly textured historical novels and narrative non-fiction that bring forgotten workshops, courts and ports back to life with archival care.",
    featured: false,
    order: 3,
    count: 196,
    tones: [4, 5, 3],
    subcategories: ["18th Century", "Maritime", "Biographical", "European"],
    relatedSlugs: ["literary-fiction", "travel", "mystery"],
    hasCollage: true,
  },
  {
    name: "Fantasy",
    slug: "fantasy",
    tagline: "Maps at the front, magic within",
    description:
      "Mythic worlds, quiet domestic magic and folklore-rooted tales crafted with the weight of old fairy stories.",
    seoIntro:
      "Our Fantasy table leans toward mythic, literary and folklore-inspired worlds — books with hand-drawn maps, memorable craft and earned wonder.",
    featured: false,
    order: 4,
    count: 274,
    tones: [5, 7, 8],
    subcategories: ["Folklore", "Low Magic", "Mythic", "Cozy Fantasy"],
    relatedSlugs: ["historical", "nature", "poetry"],
    hasCollage: true,
  },
  {
    name: "Nature Writing",
    slug: "nature",
    tagline: "Woods, weather and wild things",
    description:
      "Field notebooks, seasonal almanacs and lyrical essays on woodlands, coastlines, gardens and the patient work of noticing.",
    seoIntro:
      "Rooted in close observation, our Nature Writing section pairs classic natural history with contemporary voices writing about ecology, gardens and walking.",
    featured: false,
    order: 5,
    count: 121,
    tones: [7, 2, 4],
    subcategories: ["Field Notes", "Gardening", "Walking", "Ecology"],
    relatedSlugs: ["essays", "travel", "poetry"],
    hasCollage: true,
  },
  {
    name: "Poetry",
    slug: "poetry",
    tagline: "Small books, long echoes",
    description:
      "Slim letterpress collections, bilingual editions and contemporary verse meant to be kept on a bedside table.",
    seoIntro:
      "We stock independent poetry presses alongside timeless collected works — slim volumes chosen to be reread across seasons.",
    featured: false,
    order: 6,
    count: 98,
    tones: [8, 6, 1],
    subcategories: ["Contemporary", "Translated", "Anthologies"],
    relatedSlugs: ["literary-fiction", "essays", "nature"],
    hasCollage: true,
  },
  {
    name: "Essays",
    slug: "essays",
    tagline: "Sharp minds, open pages",
    description:
      "Personal essays, cultural criticism and notebooks on architecture, memory, craft and how we live.",
    seoIntro:
      "Thoughtful essay collections from journalists, architects, critics and novelists — ideal for an unhurried evening read.",
    featured: false,
    order: 7,
    count: 143,
    tones: [1, 3, 7],
    subcategories: ["Personal Essays", "Criticism", "Place & Rooms", "Craft"],
    relatedSlugs: ["literary-fiction", "nature", "travel"],
    hasCollage: true,
  },
  {
    name: "Travel",
    slug: "travel",
    tagline: "Elsewhere, by armchair",
    description:
      "Sleeper-train dispatches, island chronicles and literary travelogues written from slow crossings.",
    seoIntro:
      "Skip the checklist guidebooks: our Travel shelf gathers narrative journeys by rail, sea and foot from writers who linger.",
    featured: false,
    order: 8,
    count: 87,
    tones: [6, 3, 5],
    subcategories: ["Rail Journeys", "Islands", "Letters", "Cities"],
    relatedSlugs: ["nature", "historical", "essays"],
    hasCollage: false,
  },
];

/** Single source of truth: the real catalogue in src/data/books.json (via the shop catalog). */
export function getBooks(): BookItem[] {
  if (cachedBooks) return cachedBooks;
  cachedBooks = getCatalog().map((b) => ({
    _id: b._id,
    slug: b.slug,
    title: b.title,
    author: b.author,
    isbn: rawBookBySlug.get(b.slug)?.isbn ?? "",
    price: b.price,
    ...(b.compareAtPrice !== undefined ? { compareAtPrice: b.compareAtPrice } : {}),
    tone: b.tone,
    category: b.category,
    subcategory: "",
    blurb: b.blurb,
    rating: b.rating,
    stock: b.stock,
    language: b.language,
    formats: b.formats,
    availability: b.availability,
    createdAt: b.createdAt,
    sold: b.sold,
    ...(b.badge ? { badge: b.badge } : {}),
    isEditorPick: !!b.isFeatured,
    isPopular: !!b.isBestseller,
    coverImage: b.coverImage ?? "",
  }));
  return cachedBooks;
}

let cachedBooks: BookItem[] | null = null;

export function invalidateBooksCache() {
  cachedBooks = null;
}

/** Category copy is hand-written; the book counts are real. */
export const CATEGORIES: CategoryModel[] = CATEGORY_COPY.map((c) => ({
  ...c,
  count: getCatalog().filter((b) => b.category === c.slug).length,
}));

export function getCategoryBySlug(slug: string): CategoryModel | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

export const TYPO_SUGGESTIONS: Record<string, string> = {
  orcherd: "orchard",
  orchad: "orchard",
  lantrens: "lanterns",
  mistery: "mystery",
  histroical: "historical",
  fantacy: "fantasy",
  cartografer: "cartographer",
  callowey: "calloway",
};

export function getDidYouMean(query: string): string | null {
  const clean = query.trim().toLowerCase();
  if (!clean) return null;
  for (const [typo, fix] of Object.entries(TYPO_SUGGESTIONS)) {
    if (clean.includes(typo)) return clean.replace(typo, fix);
  }
  return null;
}
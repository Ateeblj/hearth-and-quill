/**
 * Server-side helpers for the real catalogue file (src/data/books.json) and its cover images
 * (public/covers/). The admin panel and `npm run dev` (via scripts/sync-covers.ts) both use this,
 * so a book added in admin goes through the same steps as `books:covers` + `books:local-covers`:
 *   1. a local image named after the slug in public/covers/ wins,
 *   2. otherwise the cover is looked up on Open Library.
 *
 * Node-only (fs). Never import this from a client component.
 */
import fs from "fs";
import path from "path";
import seedBooks from "../data/books.json";
import { connectMongo } from "./mongodb";
import BookModel from "./models/Book";

export type CatalogBook = {
  slug: string;
  title: string;
  author: string;
  category: string;
  price: number;
  tone: number;
  blurb: string;
  stock: number;
  language: string;
  formats: string[];
  isFeatured: boolean;
  isBestseller: boolean;
  isNew: boolean;
  coverImage: string;
  isbn: string;
  publisher: string;
  pages: number;
  year: number;
  rating: number;
};

const root = () => process.cwd();
const booksFile = () => path.join(root(), "src", "data", "books.json");
const coversDir = () => path.join(root(), "public", "covers");
const IMAGE_EXTS = ["jpg", "jpeg", "png", "webp"] as const;

/* ---------- where the catalogue lives ---------- */

/**
 * On Vercel the disk is read-only, so the catalogue (and uploaded covers) live in Vercel Blob.
 * Locally (`npm run dev`) they are plain files: src/data/books.json and public/covers/.
 * Force Blob locally with CATALOG_STORAGE=blob (needs BLOB_READ_WRITE_TOKEN).
 */
export const useBlob = () =>
  Boolean(process.env.BLOB_READ_WRITE_TOKEN) && (Boolean(process.env.VERCEL) || process.env.CATALOG_STORAGE === "blob");

// Loaded only when Blob is actually used (on Vercel). webpackIgnore stops Next from resolving it at compile time,
// so local `npm run dev` works even if @vercel/blob is not installed. Vercel still bundles it (the specifier is a literal).
const blobSdk = () => import(/* webpackIgnore: true */ "@vercel/blob");
const CATALOGUE_PREFIX = "catalogue/";

const isBlobUrl = (u: string) => /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(u);

/** Newest catalogue file in Blob, or null if nothing has been saved there yet. */
export async function readCatalogueBlob(): Promise<CatalogBook[] | null> {
  const { list } = await blobSdk();
  const { blobs } = await list({ prefix: CATALOGUE_PREFIX });
  const newest = [...blobs].sort((x, y) => +new Date(y.uploadedAt) - +new Date(x.uploadedAt))[0];
  if (!newest) return null;
  const res = await fetch(newest.url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Could not read the catalogue from Blob (HTTP ${res.status})`);
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) throw new Error("Catalogue in Blob is not a list of books");
  return data as CatalogBook[];
}

/** Every save is a new file with a new URL (so no CDN cache can serve an old copy); older ones are removed. */
async function writeCatalogueBlob(books: CatalogBook[]) {
  const { put, list, del } = await blobSdk();
  const saved = await put(`${CATALOGUE_PREFIX}books-${Date.now()}.json`, JSON.stringify(books, null, 2) + "\n", {
    access: "public",
    contentType: "application/json",
    addRandomSuffix: true,
  });
  const { blobs } = await list({ prefix: CATALOGUE_PREFIX });
  const old = blobs.filter((b) => b.url !== saved.url).map((b) => b.url);
  if (old.length) await del(old).catch(() => undefined);
}

/* ---------- reading / writing the catalogue ---------- */

/** The catalogue bundled with the project (used to seed Blob the first time). */
function bundledBooks(): CatalogBook[] {
  return JSON.parse(JSON.stringify(seedBooks)) as CatalogBook[];
}

/** Local file (sync). Used by the dev-time cover sync. */
export function readLocalBooks(): CatalogBook[] {
  return JSON.parse(fs.readFileSync(booksFile(), "utf8")) as CatalogBook[];
}

function writeLocalBooks(books: CatalogBook[]) {
  fs.writeFileSync(booksFile(), JSON.stringify(books, null, 2) + "\n");
}

/** The file copy: Blob on Vercel, books.json locally. */
async function loadFileBooks(): Promise<CatalogBook[]> {
  try {
    if (!useBlob()) return readLocalBooks();
    return (await readCatalogueBlob()) ?? bundledBooks();
  } catch (e) {
    console.warn("[catalogue] could not read the file copy, using the bundled one", e);
    return bundledBooks();
  }
}

/** Books from MongoDB Atlas, or null when it is not configured, unreachable or empty. */
async function loadMongoBooks(fileBooks: CatalogBook[]): Promise<CatalogBook[] | null> {
  if (!process.env.MONGODB_URI) return null;
  try {
    await connectMongo();
    const docs = (await BookModel.find().sort({ createdAt: 1 }).lean()) as Array<Record<string, any>>;
    if (!docs.length) return null;
    const bySlug = new Map(fileBooks.map((b) => [b.slug, b]));
    return docs.map((d) => {
      const f = bySlug.get(d.slug);
      return {
        slug: d.slug,
        title: d.title,
        author: d.author,
        category: d.category,
        price: d.price ?? 0,
        tone: d.tone ?? 1,
        blurb: d.blurb ?? "",
        stock: d.stock ?? 0,
        language: d.language || "English",
        formats: d.formats?.length ? [...d.formats] : ["paperback"],
        isFeatured: Boolean(d.isFeatured),
        isBestseller: Boolean(d.isBestseller),
        isNew: Boolean(d.isNewRelease),
        coverImage: d.coverImage || f?.coverImage || "",
        isbn: d.isbn || f?.isbn || "",
        publisher: f?.publisher ?? "",
        pages: f?.pages ?? 0,
        year: f?.year ?? 0,
        rating: d.rating ?? f?.rating ?? 0,
      };
    });
  } catch (e) {
    console.warn("[catalogue] MongoDB read failed, using the file copy", e);
    return null;
  }
}

/** Current catalogue: MongoDB Atlas first, the file copy as a fallback. */
export async function loadBooks(): Promise<CatalogBook[]> {
  const fileBooks = await loadFileBooks();
  return (await loadMongoBooks(fileBooks)) ?? fileBooks;
}

/** Save only what changed to MongoDB, so other books' live stock is left alone. */
async function saveMongoBooks(before: Map<string, string>, books: CatalogBook[], seedAll: boolean) {
  await connectMongo();
  for (const b of books) {
    if (!seedAll && before.get(b.slug) === JSON.stringify(b)) continue;
    const { isNew, publisher, pages, year, ...fields } = b;
    await BookModel.updateOne(
      { slug: b.slug },
      {
        $set: {
          ...fields,
          isNewRelease: isNew,
          availability: b.stock > 0 ? "in-stock" : "out-of-stock",
        },
      },
      { upsert: true },
    );
  }
  const kept = new Set(books.map((b) => b.slug));
  const removed = [...before.keys()].filter((slug) => !kept.has(slug));
  if (removed.length) await BookModel.deleteMany({ slug: { $in: removed } });
}

/** Run one read-modify-write at a time so two quick admin clicks can't overwrite each other. */
let queue: Promise<unknown> = Promise.resolve();
export function updateBooks<T>(fn: (books: CatalogBook[]) => T | Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const fileBooks = await loadFileBooks();
    const fromDb = await loadMongoBooks(fileBooks);
    const books = fromDb ?? fileBooks;
    const before = new Map(books.map((b) => [b.slug, JSON.stringify(b)]));
    const result = await fn(books);
    const useDb = Boolean(process.env.MONGODB_URI);
    if (useDb) await saveMongoBooks(before, books, !fromDb);
    try {
      if (useBlob()) await writeCatalogueBlob(books);
      else writeLocalBooks(books);
    } catch (e) {
      // Vercel's disk is read-only. That is fine once MongoDB has the change.
      if (!useDb) throw e;
      console.warn("[catalogue] file copy not updated", e);
    }
    return result;
  });
  queue = run.catch(() => undefined);
  return run;
}

/**
 * On Vercel the site is static, so saved changes go live when it is rebuilt.
 * A "Deploy Hook" (Vercel → Settings → Git → Deploy Hooks) rebuilds it; its URL goes in VERCEL_DEPLOY_HOOK_URL.
 */
export type DeployState = "local" | "triggered" | "not-configured" | "failed";
export async function triggerDeploy(): Promise<DeployState> {
  if (!useBlob()) return "local"; // `npm run dev` picks up file changes by itself
  const hook = process.env.VERCEL_DEPLOY_HOOK_URL;
  if (!hook) return "not-configured";
  try {
    const res = await fetch(hook, { method: "POST", signal: AbortSignal.timeout(8000) });
    return res.ok ? "triggered" : "failed";
  } catch {
    return "failed";
  }
}

export function slugify(title: string) {
  return title
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

/** Slugs end up in file names, so only allow plain ones. */
export const isSafeSlug = (s: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s) && s.length <= 120;

/* ---------- local covers (public/covers) ---------- */

const stripQuery = (u: string) => u.split("?")[0]!;

/** "/covers/the-hobbit.jpg" if such a file exists for this slug, otherwise null. */
export function findLocalCover(slug: string): string | null {
  if (useBlob() || !isSafeSlug(slug) || !fs.existsSync(coversDir())) return null;
  const file = fs.readdirSync(coversDir()).find((f) => {
    const ext = path.extname(f).slice(1).toLowerCase();
    return (IMAGE_EXTS as readonly string[]).includes(ext) && path.basename(f, path.extname(f)).toLowerCase() === slug;
  });
  return file ? `/covers/${file}` : null;
}

function sniffImageExt(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 12 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

export const MAX_COVER_BYTES = 4 * 1024 * 1024;

const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

/**
 * Saves an uploaded cover and returns the path/URL to store in books.json.
 * Vercel: uploaded to Blob (and the book's previous Blob cover is removed). Local: public/covers/<slug>.<ext>.
 */
export async function saveCover(
  slug: string,
  buf: Buffer,
  previous?: string,
): Promise<{ ok: true; path: string } | { ok: false; message: string }> {
  if (!isSafeSlug(slug)) return { ok: false, message: "Invalid book." };
  if (buf.length > MAX_COVER_BYTES) return { ok: false, message: "Image is too large (max 4 MB)." };
  const ext = sniffImageExt(buf);
  if (!ext) return { ok: false, message: "Please choose a JPG, PNG or WebP image." };

  if (useBlob()) {
    try {
      const { put } = await blobSdk();
      const blob = await put(`covers/${slug}.${ext}`, buf, { access: "public", contentType: MIME[ext], addRandomSuffix: true });
      if (previous) await deleteBlobCover(previous);
      return { ok: true, path: blob.url };
    } catch (e) {
      return { ok: false, message: `Could not upload the image (${e instanceof Error ? e.message : "storage error"}).` };
    }
  }

  if (process.env.VERCEL) {
    return { ok: false, message: "Cover storage is not set up. Connect a Vercel Blob store to this project and redeploy." };
  }

  fs.mkdirSync(coversDir(), { recursive: true });
  removeLocalCovers(slug); // so an old .png can't shadow the new .jpg
  fs.writeFileSync(path.join(coversDir(), `${slug}.${ext}`), buf);
  // ?v= makes the browser load the new picture when a cover is replaced
  return { ok: true, path: `/covers/${slug}.${ext}?v=${Date.now()}` };
}

async function deleteBlobCover(url: string) {
  if (!isBlobUrl(url)) return;
  try {
    const { del } = await blobSdk();
    await del(url);
  } catch {
    /* an orphaned image is harmless */
  }
}

/** Removes a book's own cover file when the book is deleted. */
export async function removeCover(slug: string, previous?: string) {
  if (useBlob()) {
    if (previous) await deleteBlobCover(previous);
    return;
  }
  removeLocalCovers(slug);
}

export function removeLocalCovers(slug: string) {
  if (!isSafeSlug(slug) || !fs.existsSync(coversDir())) return;
  for (const f of fs.readdirSync(coversDir())) {
    const ext = path.extname(f).slice(1).toLowerCase();
    if ((IMAGE_EXTS as readonly string[]).includes(ext) && path.basename(f, path.extname(f)).toLowerCase() === slug) {
      fs.rmSync(path.join(coversDir(), f), { force: true });
    }
  }
}

/* ---------- Open Library lookup (same matching rules as scripts/fetch-covers.ts) ---------- */

type OLDoc = {
  title?: string; author_name?: string[]; cover_i?: number; isbn?: string[];
  first_publish_year?: number; number_of_pages_median?: number; publisher?: string[];
  ratings_average?: number; ratings_count?: number;
};

export type CoverInfo = { coverImage: string; isbn?: string; year?: number; pages?: number; publisher?: string; rating?: number };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const firstAuthor = (a: string) => a.split(/&| and /)[0]!.trim();

export function pickMatch(docs: OLDoc[], book: { title: string; author: string }): OLDoc | null {
  const t = norm(book.title);
  const lastName = norm(firstAuthor(book.author)).split(" ").pop() ?? "";
  const withCover = docs.filter((d) => d.cover_i);
  const authorOk = (d: OLDoc) => (d.author_name ?? []).some((n) => norm(n).includes(lastName));
  return (
    withCover.find((d) => norm(d.title ?? "") === t && authorOk(d)) ??
    withCover.find((d) => norm(d.title ?? "").startsWith(t) && authorOk(d)) ??
    withCover.find((d) => authorOk(d)) ??
    null
  );
}

const FIELDS = "title,author_name,cover_i,isbn,first_publish_year,number_of_pages_median,publisher,ratings_average,ratings_count";

async function searchOpenLibrary(params: Record<string, string>): Promise<OLDoc[]> {
  const api = process.env.OPENLIBRARY_API ?? "https://openlibrary.org";
  const url = new URL("/search.json", api);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set("limit", "8");
  url.searchParams.set("fields", FIELDS);
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "HearthAndQuill-student-project (admin covers)" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return ((await res.json()) as { docs?: OLDoc[] }).docs ?? [];
    } catch {
      if (attempt === 2) return [];
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  return [];
}

/** Finds a cover (and a few facts) on Open Library. Returns null when offline or nothing matches. */
export async function lookupCover(book: { title: string; author: string; isbn?: string }): Promise<CoverInfo | null> {
  const covers = process.env.OPENLIBRARY_COVERS ?? "https://covers.openlibrary.org";
  let doc: OLDoc | null = null;
  const isbn = (book.isbn ?? "").replace(/[^0-9X]/gi, "");
  if (isbn.length >= 10) doc = (await searchOpenLibrary({ isbn })).find((d) => d.cover_i) ?? null;
  if (!doc) doc = pickMatch(await searchOpenLibrary({ title: book.title, author: firstAuthor(book.author) }), book);
  if (!doc?.cover_i) return null;
  const isbn13 = (doc.isbn ?? []).find((x) => /^97[89]\d{10}$/.test(x));
  return {
    // ?default=false -> 404 instead of a blank pixel, so the site falls back to the typographic cover
    coverImage: `${covers}/b/id/${doc.cover_i}-L.jpg?default=false`,
    ...(isbn13 ? { isbn: isbn13 } : {}),
    ...(doc.first_publish_year ? { year: doc.first_publish_year } : {}),
    ...(doc.number_of_pages_median ? { pages: doc.number_of_pages_median } : {}),
    ...(doc.publisher?.[0] ? { publisher: doc.publisher[0] } : {}),
    ...(doc.ratings_average && (doc.ratings_count ?? 0) >= 10 ? { rating: Math.round(doc.ratings_average * 10) / 10 } : {}),
  };
}

/** Copies Open Library facts onto a book, without overwriting what an admin typed in. */
export function applyCoverInfo(book: CatalogBook, info: CoverInfo) {
  book.coverImage = info.coverImage;
  if (!book.isbn && info.isbn) book.isbn = info.isbn;
  if (!book.year && info.year) book.year = info.year;
  if (!book.pages && info.pages) book.pages = info.pages;
  if (!book.publisher && info.publisher) book.publisher = info.publisher;
  if (!book.rating && info.rating) book.rating = info.rating;
}

/* ---------- whole-catalogue sync (what `npm run dev` runs first) ---------- */

/**
 * Same result as `npm run books:covers` followed by `npm run books:local-covers`:
 * books without a cover get one from Open Library, then any image in public/covers/<slug>.* wins.
 * Never throws, so it can never block `npm run dev`.
 */
export async function syncCovers(log: (msg: string) => void = () => { }) {
  const books = readLocalBooks();
  let fetched = 0;
  let linked = 0;
  const missing: string[] = [];

  for (const book of books) {
    const local = findLocalCover(book.slug);
    if (local) {
      if (stripQuery(book.coverImage ?? "") !== local) { book.coverImage = local; linked++; }
      continue;
    }
    if (book.coverImage) continue;
    const info = await lookupCover(book);
    if (info) { applyCoverInfo(book, info); fetched++; log(`  cover found: ${book.title}`); }
    else missing.push(book.title);
    await new Promise((r) => setTimeout(r, 350)); // be polite to the free API
  }

  // runs before the dev server starts, so nothing else is writing the file
  if (fetched || linked) writeLocalBooks(books);
  return { fetched, linked, missing };
}
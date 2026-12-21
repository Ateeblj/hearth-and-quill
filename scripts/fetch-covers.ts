/**
 * Fills in real cover images (and ISBN, page count, first-publish year, rating) for every
 * book in src/data/books.json using the free Open Library API.
 *
 * Usage:
 *   npm run books:covers            # only fills books that still have no cover
 *   npm run books:covers -- --force # re-fetch everything
 *
 * Needs internet access. Safe to re-run any time.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(__dirname, "../src/data/books.json");
const API = process.env.OPENLIBRARY_API ?? "https://openlibrary.org";
const COVERS = process.env.OPENLIBRARY_COVERS ?? "https://covers.openlibrary.org";
const force = process.argv.includes("--force");

type Book = {
  slug: string; title: string; author: string;
  coverImage: string; isbn: string; publisher: string; pages: number; year: number; rating: number;
  [k: string]: unknown;
};
type Doc = {
  title?: string; author_name?: string[]; cover_i?: number; isbn?: string[];
  first_publish_year?: number; number_of_pages_median?: number; publisher?: string[];
  ratings_average?: number; ratings_count?: number;
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const firstAuthor = (a: string) => a.split(/&| and /)[0]!.trim();

/** Best Open Library result: has a cover, and the title matches exactly (or at least closely). */
export function pickMatch(docs: Doc[], book: Pick<Book, "title" | "author">): Doc | null {
  const t = norm(book.title);
  const lastName = norm(firstAuthor(book.author)).split(" ").pop() ?? "";
  const withCover = docs.filter((d) => d.cover_i);
  const authorOk = (d: Doc) => (d.author_name ?? []).some((n) => norm(n).includes(lastName));
  return (
    withCover.find((d) => norm(d.title ?? "") === t && authorOk(d)) ??
    withCover.find((d) => norm(d.title ?? "").startsWith(t) && authorOk(d)) ??
    withCover.find((d) => authorOk(d)) ??
    null
  );
}

async function search(book: Book): Promise<Doc[]> {
  const url = new URL("/search.json", API);
  url.searchParams.set("title", book.title);
  url.searchParams.set("author", firstAuthor(book.author));
  url.searchParams.set("limit", "8");
  url.searchParams.set("fields", "title,author_name,cover_i,isbn,first_publish_year,number_of_pages_median,publisher,ratings_average,ratings_count");
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "HearthAndQuill-student-project (covers script)" } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { docs?: Doc[] };
      return json.docs ?? [];
    } catch (e) {
      if (attempt === 3) throw e;
      await new Promise((r) => setTimeout(r, 800 * attempt));
    }
  }
  return [];
}

async function main() {
  const books: Book[] = JSON.parse(fs.readFileSync(FILE, "utf8"));
  const missing: string[] = [];
  let updated = 0;

  for (const [i, book] of books.entries()) {
    if (book.coverImage && !force) continue;
    process.stdout.write(`[${i + 1}/${books.length}] ${book.title} … `);
    try {
      const doc = pickMatch(await search(book), book);
      if (!doc?.cover_i) { console.log("no cover found"); missing.push(book.title); continue; }
      // ?default=false makes Open Library answer 404 (instead of a blank pixel) when a cover is gone,
      // so the site can fall back to the typographic cover.
      book.coverImage = `${COVERS}/b/id/${doc.cover_i}-L.jpg?default=false`;
      const isbn13 = (doc.isbn ?? []).find((x) => /^97[89]\d{10}$/.test(x));
      if (isbn13) book.isbn = isbn13;
      if (doc.first_publish_year) book.year = doc.first_publish_year;
      if (doc.number_of_pages_median) book.pages = doc.number_of_pages_median;
      if (doc.publisher?.[0]) book.publisher = doc.publisher[0];
      if (doc.ratings_average && (doc.ratings_count ?? 0) >= 10) book.rating = Math.round(doc.ratings_average * 10) / 10;
      updated++;
      console.log("ok");
    } catch (e) {
      console.log(`failed (${(e as Error).message})`);
      missing.push(book.title);
    }
    await new Promise((r) => setTimeout(r, 350)); // be polite to the free API
  }

  fs.writeFileSync(FILE, JSON.stringify(books, null, 2) + "\n");
  console.log(`\n✅ Updated ${updated} books. ${missing.length ? `No cover for: ${missing.join(", ")}` : "All books have covers."}`);
}

// Only run when executed directly (so pickMatch can be imported in tests)
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}

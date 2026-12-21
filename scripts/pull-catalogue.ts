/**
 * Copies the live catalogue from Vercel Blob into src/data/books.json.
 * Runs automatically before `npm run build` (so every Vercel build contains the books added in admin),
 * and by hand with `npm run books:pull` when you want your local copy to match the live site.
 *
 * Needs BLOB_READ_WRITE_TOKEN (Vercel sets it; locally put it in .env.local).
 * Never fails the build: with no token, or nothing in Blob yet, it keeps the books.json in the project.
 */
import fs from "fs";
import path from "path";
import dotenv from "dotenv";

dotenv.config({ path: path.join(process.cwd(), ".env.local") }); // no-op when the file is missing (e.g. on Vercel)

async function main() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    console.log("📚 No BLOB_READ_WRITE_TOKEN, so using src/data/books.json from the project.");
    return;
  }
  const { readCatalogueBlob } = await import("../src/lib/catalog-store");
  const books = await readCatalogueBlob();
  if (!books || books.length === 0) {
    console.log("📚 Nothing in Blob yet (the first admin save creates it), so using src/data/books.json from the project.");
    return;
  }
  const file = path.join(process.cwd(), "src", "data", "books.json");
  fs.writeFileSync(file, JSON.stringify(books, null, 2) + "\n");
  console.log(`📚 Loaded ${books.length} books from Vercel Blob into src/data/books.json.`);
}

main()
  .catch((e) => console.warn("📚 Could not read the catalogue from Blob, using the project's books.json:", e instanceof Error ? e.message : e))
  .finally(() => process.exit(0));

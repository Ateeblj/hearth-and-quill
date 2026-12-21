/**
 * Links every image in public/covers/ to the book with the same slug in src/data/books.json.
 * File name = book slug, e.g. public/covers/the-hobbit.jpg  ->  "the-hobbit"
 * Usage: npm run books:local-covers
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FILE = path.join(__dirname, "../src/data/books.json");
const DIR = path.join(__dirname, "../public/covers");
const EXTS = [".jpg", ".jpeg", ".png", ".webp"];

const files = fs.existsSync(DIR) ? fs.readdirSync(DIR) : [];
const books: { slug: string; title: string; coverImage: string }[] = JSON.parse(fs.readFileSync(FILE, "utf8"));

let linked = 0;
const without: string[] = [];

for (const book of books) {
  const match = files.find((f) => {
    const ext = path.extname(f).toLowerCase();
    return EXTS.includes(ext) && path.basename(f, path.extname(f)).toLowerCase() === book.slug;
  });
  if (match) {
    book.coverImage = `/covers/${match}`;
    linked++;
  } else if (!book.coverImage) {
    without.push(book.title);
  }
}

fs.writeFileSync(FILE, JSON.stringify(books, null, 2) + "\n");
console.log(`✅ Linked ${linked} local covers.`);
if (without.length) console.log(`Still without a cover: ${without.join(", ")}`);

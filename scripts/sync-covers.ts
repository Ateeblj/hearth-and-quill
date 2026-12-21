/**
 * Runs automatically before `npm run dev` (see "predev" in package.json).
 * Gives every book a cover, exactly like `npm run books:covers` then `npm run books:local-covers`:
 *   - an image in public/covers/<slug>.jpg|png|webp is linked to that book (it wins), and
 *   - books that still have no cover are looked up on Open Library.
 * Books you added in the admin panel are in src/data/books.json, so they are covered too.
 *
 * It never fails: offline or nothing found just means the dev server starts anyway
 * (those books show the typographic cover until a cover is found).
 *
 * Skip it once with:  npx next dev      Run it by hand with:  npm run books:sync
 */
import { syncCovers } from "../src/lib/catalog-store";

async function main() {
  console.log("📚 Checking book covers…");
  const { fetched, linked, missing } = await syncCovers(console.log);
  console.log(`📚 Covers ready: ${fetched} found online, ${linked} linked from public/covers.`);
  if (missing.length) console.log(`   No cover yet for: ${missing.join(", ")} (add one in admin → Books, or put it in public/covers/)`);
}

main()
  .catch((e) => console.warn("📚 Cover check skipped:", e instanceof Error ? e.message : e))
  .finally(() => process.exit(0));

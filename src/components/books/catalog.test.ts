import { describe, expect, it } from "vitest";
import { filterBooks, getCatalog, PAGE_SIZE, PRICE_MAX, type ShopFilters } from "./catalog";

const base: ShopFilters = { q: "", sort: "featured", page: 1, cat: [], lang: [], avail: [], format: [], rating: 0, min: 0, max: PRICE_MAX };
const all = getCatalog();

describe("shop filters", () => {
  it("loads the real catalogue with PKR prices", () => {
    expect(all.length).toBeGreaterThanOrEqual(30);
    expect(all.every((book) => book.price >= 500 && book.price <= PRICE_MAX)).toBe(true);
    expect(new Set(all.map((book) => book.slug)).size).toBe(all.length);
  });

  it("shows at most 24 books per page", () => {
    const r = filterBooks(all, base);
    expect(r.items).toHaveLength(Math.min(PAGE_SIZE, r.total));
  });
  it("hides out-of-stock books by default", () => {
    const r = filterBooks(all, { ...base, page: 1 });
    const total = all.filter((b) => b.availability !== "out-of-stock").length;
    expect(r.total).toBe(total);
  });
  it("shows out-of-stock only when asked", () => {
    const r = filterBooks(all, { ...base, avail: ["out-of-stock"] });
    expect(r.items.every((b) => b.availability === "out-of-stock")).toBe(true);
  });
  it("4+ stars excludes lower ratings", () => {
    expect(filterBooks(all, { ...base, rating: 4 }).items.every((b) => b.rating >= 4)).toBe(true);
  });
  it("sorts price low to high", () => {
    const p = filterBooks(all, { ...base, sort: "price-asc" }).items.map((b) => b.price);
    expect(p).toEqual([...p].sort((a, b) => a - b));
  });
  it("clamps a page beyond the last one", () => {
    const r = filterBooks(all, { ...base, page: 999 });
    expect(r.page).toBe(r.pages);
  });
});

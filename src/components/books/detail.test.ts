import { describe, expect, it } from "vitest";
import { clampQty, stockStatus } from "./detail";

describe("book detail rules", () => {
  it("quantity never goes below 1", () => expect(clampQty(0, { stock: 8, status: "in-stock" })).toBe(1));
  it("quantity never exceeds stock", () => expect(clampQty(20, { stock: 8, status: "in-stock" })).toBe(8));
  it("5 or fewer left is low stock", () => expect(stockStatus(5, false)).toBe("low-stock"));
  it("0 left is out of stock", () => expect(stockStatus(0, false)).toBe("out-of-stock"));
});

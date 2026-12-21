"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { connectMongo } from "@/lib/mongodb";
import {
  BookModel,
  CategoryModel,
  ContactMessageModel,
  CouponModel,
  OrderModel,
  ReviewModel,
  StoreSettingModel,
  UserModel,
} from "@/lib/models";
import { requireUser } from "@/lib/auth/actions";
import { MOCK_ORDERS } from "@/lib/account-data";
import { listDemoOrders, updateDemoOrder } from "@/lib/demo-orders";
import {
  localDeleteCategory,
  localDeleteCoupon,
  localDeleteMessage,
  localDeleteReview,
  localGetSettings,
  localListCategories,
  localListCoupons,
  localListMessages,
  localListReviews,
  localSaveCategories,
  localSaveCoupons,
  localSaveReviews,
  localSaveSettings,
  localToggleCategoryFeatured,
  localToggleCoupon,
  localUpdateMessageStatus,
  localUpdateReviewStatus,
  localUpsertCategory,
  localUpsertCoupon,
} from "@/lib/admin-local-store";
import { CATEGORIES, invalidateBooksCache } from "@/lib/bookstore-data";
import { invalidateCatalogCache } from "@/components/books/catalog";
import { ADMIN_COUPONS, ADMIN_REVIEWS } from "@/lib/support-admin-data";
import { FREE_SHIPPING_OVER, LANGUAGES } from "@/lib/constants";
import {
  loadBooks,
  updateBooks,
  useBlob,
  triggerDeploy,
  slugify,
  isSafeSlug,
  findLocalCover,
  saveCover,
  removeCover,
  lookupCover,
  applyCoverInfo,
  MAX_COVER_BYTES,
  type CatalogBook,
  type DeployState,
} from "@/lib/catalog-store";

function unwrap<T>(payload: { data?: T } | T): T {
  if (payload && typeof payload === "object" && "data" in (payload as object)) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

async function requireAdmin() {
  return requireUser(["admin"]);
}

/**
 * Books live in src/data/books.json, the one file the home page, shop, detail page and cart read.
 * Adding, editing or deleting a book here edits that file (and public/covers/), so the storefront
 * shows the change right away in `npm run dev`.
 */

const CATEGORY_SLUGS = CATEGORIES.map((c) => c.slug);

const bookFields = {
  title: z.string().trim().min(1, "Title is required").max(200),
  author: z.string().trim().min(1, "Author is required").max(200),
  isbn: z.string().trim().max(20),
  price: z.number().min(0).max(10_000_000),
  stock: z.number().int().min(0).max(1_000_000),
  category: z.string().refine((c) => CATEGORY_SLUGS.includes(c), "Choose a category from the list"),
  blurb: z.string().trim().max(2000),
  language: z.enum(LANGUAGES),
  formats: z.array(z.enum(["paperback", "hardcover"])).min(1, "Pick at least one format"),
  isFeatured: z.boolean(),
  isBestseller: z.boolean(),
  isNew: z.boolean(),
};

const updateBookSchema = z.object({
  id: z.string().min(1),
  patch: z.object(bookFields).partial(),
});

const failure = (message: string, error = "INVALID") => ({ ok: false as const, error, message });
const firstIssue = (e: z.ZodError) => e.issues[0]?.message ?? "Please check the form.";

function refreshStorefront() {
  invalidateCatalogCache();
  invalidateBooksCache();
  try {
    revalidatePath("/", "layout");
  } catch {
    /* not fatal: a browser refresh still shows the change */
  }
}

async function syncBookToMongo(b: CatalogBook) {
  try {
    await connectMongo();
    await BookModel.findOneAndUpdate(
      { slug: b.slug },
      {
        $set: {
          slug: b.slug,
          title: b.title,
          author: b.author,
          isbn: b.isbn || "",
          price: b.price,
          tone: b.tone || 1,
          category: b.category,
          blurb: b.blurb || "",
          description: b.blurb || "",
          rating: b.rating ?? 0,
          stock: b.stock ?? 0,
          language: b.language || "English",
          formats: b.formats?.length ? b.formats : ["paperback"],
          availability: (b.stock ?? 0) > 0 ? "in-stock" : "out-of-stock",
          coverImage: b.coverImage || "",
          isFeatured: Boolean(b.isFeatured),
          isBestseller: Boolean(b.isBestseller),
          isNewRelease: Boolean(b.isNew),
          badge: b.isNew ? "new" : b.isBestseller ? "bestseller" : null,
        },
      },
      { upsert: true, new: true },
    );
  } catch (e) {
    console.warn("[syncBookToMongo]", e);
  }
}

async function deleteBookFromMongo(slug: string) {
  try {
    await connectMongo();
    await BookModel.deleteOne({ slug });
  } catch (e) {
    console.warn("[deleteBookFromMongo]", e);
  }
}

/**
 * After a successful change: refresh pages, and on Vercel start a rebuild so the (static) storefront
 * picks the change up. Locally the dev server already reloads by itself.
 */
async function publish<T extends { ok: boolean }>(result: T): Promise<T & { deploy: DeployState | "none" }> {
  if (!result.ok) return { ...result, deploy: "none" };
  refreshStorefront();
  return { ...result, deploy: await triggerDeploy() };
}

function serializeBook(b: CatalogBook) {
  return {
    _id: b.slug,
    slug: b.slug,
    title: b.title,
    author: b.author,
    isbn: b.isbn || "",
    price: b.price,
    tone: b.tone,
    category: b.category,
    blurb: b.blurb || "",
    rating: b.rating ?? 0,
    stock: b.stock ?? 0,
    language: b.language || "English",
    formats: b.formats?.length ? b.formats : ["paperback"],
    availability: (b.stock ?? 0) > 0 ? ("in-stock" as const) : ("out-of-stock" as const),
    isFeatured: Boolean(b.isFeatured),
    isBestseller: Boolean(b.isBestseller),
    isNew: Boolean(b.isNew),
    coverImage: b.coverImage || "",
  };
}

function serializeOrder(doc: any) {
  // Always return plain JSON-safe objects (no mongoose document graphs).
  const items = Array.isArray(doc?.items) ? doc.items : [];
  return {
    _id: String(doc?._id ?? doc?.orderNumber ?? ""),
    orderNumber: String(doc?.orderNumber ?? ""),
    status: String(doc?.status ?? "pending"),
    paymentStatus: String(doc?.paymentStatus ?? "pending"),
    paymentMethod: String(doc?.paymentMethod ?? "cod"),
    total: Number(doc?.total ?? 0),
    subtotal: Number(doc?.subtotal ?? 0),
    shipping: Number(doc?.shipping ?? 0),
    discount: Number(doc?.discount ?? 0),
    currency: String(doc?.currency || "PKR"),
    guestEmail: String(doc?.guestEmail ?? ""),
    guestPhone: String(doc?.guestPhone ?? ""),
    isGuest: Boolean(doc?.isGuest),
    items: items.map((i: any) => ({
      bookId: String(i?.bookId ?? ""),
      title: String(i?.title ?? ""),
      author: String(i?.author ?? ""),
      quantity: Number(i?.quantity ?? i?.qty ?? 1),
      unitPrice: Number(i?.unitPrice ?? i?.price ?? 0),
      format: String(i?.format ?? "paperback"),
    })),
    shippingAddress: doc?.shippingAddress
      ? {
          fullName: String(doc.shippingAddress.fullName ?? ""),
          phone: String(doc.shippingAddress.phone ?? ""),
          line1: String(doc.shippingAddress.line1 ?? doc.shippingAddress ?? ""),
          city: String(doc.shippingAddress.city ?? ""),
          country: String(doc.shippingAddress.country ?? "Pakistan"),
        }
      : { fullName: "", phone: "", line1: "", city: "", country: "Pakistan" },
    createdAt: doc?.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updatedAt: doc?.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
    trackingNumber: doc?.trackingNumber != null ? String(doc.trackingNumber) : null,
  };
}

const listBooksInputSchema = z
  .object({
    q: z.string().optional(),
    limit: z.number().int().min(1).max(500).optional(),
  })
  .optional();

/** List books for admin, newest first (straight from books.json). */
export async function adminListBooks(payload?: { data?: unknown } | unknown) {
  await requireAdmin();
  const parsed = listBooksInputSchema.safeParse(unwrap(payload) ?? {});
  if (!parsed.success) return { ok: false as const, error: "INVALID", books: [] as ReturnType<typeof serializeBook>[], storage: "files" as const, canPublish: false };
  const limit = parsed.data?.limit ?? 500;
  const q = parsed.data?.q?.trim().toLowerCase();
  let books = (await loadBooks()).reverse();
  if (q) {
    books = books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.author.toLowerCase().includes(q) ||
        (b.isbn ?? "").toLowerCase().includes(q),
    );
  }
  return {
    ok: true as const,
    books: books.slice(0, limit).map(serializeBook),
    source: "catalog" as const,
    /** "blob" = live site (changes need a rebuild), "files" = local dev */
    storage: (useBlob() ? "blob" : "files") as "blob" | "files",
    canPublish: Boolean(process.env.VERCEL_DEPLOY_HOOK_URL),
  };
}

function formString(fd: FormData, key: string) {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
}

function formFile(fd: FormData, key: string): File | null {
  const v = fd.get(key);
  return v instanceof File && v.size > 0 ? v : null;
}

/**
 * Create a book from the admin form (FormData, so a cover image can come along).
 * Cover order: uploaded image, then pasted image URL, then an image already in public/covers/<slug>.*,
 * then Open Library (same lookup as `npm run books:covers`).
 */
export async function adminCreateBook(fd: FormData) {
  await requireAdmin();
  if (!(fd instanceof FormData)) return failure("Could not read the form.");

  const parsed = z
    .object({
      ...bookFields,
      coverUrl: z
        .string()
        .trim()
        .max(500)
        .refine((u) => u === "" || /^https?:\/\/\S+$/i.test(u), "Cover link must start with http:// or https://"),
    })
    .safeParse({
      title: formString(fd, "title"),
      author: formString(fd, "author"),
      isbn: formString(fd, "isbn"),
      price: Number(formString(fd, "price") || 0),
      stock: Number(formString(fd, "stock") || 0),
      category: formString(fd, "category"),
      blurb: formString(fd, "blurb"),
      language: formString(fd, "language") || "English",
      formats: fd.getAll("formats").map(String),
      isFeatured: formString(fd, "isFeatured") === "true",
      isBestseller: formString(fd, "isBestseller") === "true",
      isNew: formString(fd, "isNew") === "true",
      coverUrl: formString(fd, "coverUrl"),
    });
  if (!parsed.success) return failure(firstIssue(parsed.error));
  const { coverUrl, ...data } = parsed.data;

  const slug = slugify(data.title);
  if (!isSafeSlug(slug)) return failure("Please use letters or numbers in the title.");

  const file = formFile(fd, "cover");
  let uploaded: Buffer | null = null;
  if (file) {
    if (file.size > MAX_COVER_BYTES) return failure("Cover image is too large (max 4 MB).");
    uploaded = Buffer.from(await file.arrayBuffer());
  }

  const result = await updateBooks(async (books) => {
    let coverStatus: "uploaded" | "url" | "local" | "openlibrary" | "none" = "none";
    if (books.some((b) => b.slug === slug)) {
      return failure("A book with this title already exists.", "SLUG_EXISTS");
    }
    const book: CatalogBook = {
      slug,
      title: data.title,
      author: data.author,
      category: data.category,
      price: data.price,
      tone: (books.length % 8) + 1,
      blurb: data.blurb,
      stock: data.stock,
      language: data.language,
      formats: data.formats,
      isFeatured: data.isFeatured,
      isBestseller: data.isBestseller,
      isNew: data.isNew,
      coverImage: "",
      isbn: data.isbn,
      publisher: "",
      pages: 0,
      year: 0,
      rating: 0,
    };

    if (uploaded) {
      const saved = await saveCover(slug, uploaded);
      if (!saved.ok) return failure(saved.message);
      book.coverImage = saved.path;
      coverStatus = "uploaded";
    } else if (coverUrl) {
      book.coverImage = coverUrl;
      coverStatus = "url";
    } else {
      const local = findLocalCover(slug);
      if (local) {
        book.coverImage = local;
        coverStatus = "local";
      } else {
        const info = await lookupCover(book);
        if (info) {
          applyCoverInfo(book, info);
          coverStatus = "openlibrary";
        }
      }
    }

    books.push(book);
    return { ok: true as const, book: serializeBook(book), coverStatus, rawBook: book };
  });

  if (result.ok && "rawBook" in result && result.rawBook) {
    await syncBookToMongo(result.rawBook);
  }
  return publish(result);
}

/** Update book fields (title/slug stay the same, so the book's URL and any carts keep working). */
export async function adminUpdateBook(payload: { data?: unknown } | unknown) {
  await requireAdmin();
  const parsed = updateBookSchema.safeParse(unwrap(payload));
  if (!parsed.success) return failure(firstIssue(parsed.error));
  const { id, patch } = parsed.data;
  const result = await updateBooks((books) => {
    const book = books.find((b) => b.slug === id);
    if (!book) return { ok: false as const, error: "NOT_FOUND" };
    Object.assign(book, patch);
    return { ok: true as const, book: serializeBook(book), rawBook: book };
  });
  if (result.ok && "rawBook" in result && result.rawBook) {
    await syncBookToMongo(result.rawBook);
  }
  return publish(result);
}

const updateStockSchema = z.object({
  id: z.string().min(1),
  stock: z.number().int().min(0).max(1_000_000),
});

/** Update stock only (inventory). 0 means out of stock on the storefront. */
export async function adminUpdateStock(payload: { data?: unknown } | unknown) {
  await requireAdmin();
  const parsed = updateStockSchema.safeParse(unwrap(payload));
  if (!parsed.success) return failure(firstIssue(parsed.error));
  const { id, stock } = parsed.data;
  const result = await updateBooks((books) => {
    const book = books.find((b) => b.slug === id);
    if (!book) return { ok: false as const, error: "NOT_FOUND" };
    book.stock = stock;
    return { ok: true as const, book: serializeBook(book), rawBook: book };
  });
  if (result.ok && "rawBook" in result && result.rawBook) {
    await syncBookToMongo(result.rawBook);
  }
  return publish(result);
}

const deleteBookSchema = z.object({ id: z.string().min(1) });

/** Delete a book from the catalogue (and its uploaded cover file). */
export async function adminDeleteBook(payload: { data?: unknown } | unknown) {
  await requireAdmin();
  const parsed = deleteBookSchema.safeParse(unwrap(payload));
  if (!parsed.success) return failure(firstIssue(parsed.error));
  const { id } = parsed.data;
  let previousCover = "";
  const result = await updateBooks((books) => {
    const i = books.findIndex((b) => b.slug === id);
    if (i < 0) return { ok: false as const, error: "NOT_FOUND" };
    previousCover = books[i]!.coverImage || "";
    books.splice(i, 1);
    return { ok: true as const };
  });
  if (result.ok) {
    await Promise.all([removeCover(id, previousCover), deleteBookFromMongo(id)]);
  }
  return publish(result);
}

/** Replace a book's cover with an uploaded image (FormData: id + cover). */
export async function adminUploadCover(fd: FormData) {
  await requireAdmin();
  if (!(fd instanceof FormData)) return failure("Could not read the upload.");
  const id = formString(fd, "id");
  const file = formFile(fd, "cover");
  if (!file) return failure("Choose an image first.");
  if (file.size > MAX_COVER_BYTES) return failure("Image is too large (max 4 MB).");
  const buf = Buffer.from(await file.arrayBuffer());
  const result = await updateBooks(async (books) => {
    const book = books.find((b) => b.slug === id);
    if (!book) return { ok: false as const, error: "NOT_FOUND", message: "Book not found." };
    const saved = await saveCover(book.slug, buf, book.coverImage);
    if (!saved.ok) return failure(saved.message);
    book.coverImage = saved.path;
    return { ok: true as const, book: serializeBook(book), rawBook: book };
  });
  if (result.ok && "rawBook" in result && result.rawBook) {
    await syncBookToMongo(result.rawBook);
  }
  return publish(result);
}

/** Look the cover up on Open Library (the same lookup as `npm run books:covers`). */
export async function adminFindCover(payload: { data?: unknown } | unknown) {
  await requireAdmin();
  const parsed = deleteBookSchema.safeParse(unwrap(payload));
  if (!parsed.success) return failure(firstIssue(parsed.error));
  const current = (await loadBooks()).find((b) => b.slug === parsed.data.id);
  if (!current) return { ok: false as const, error: "NOT_FOUND", message: "Book not found." };
  const info = await lookupCover(current);
  if (!info) return failure("No cover found on Open Library. Try uploading one.", "NO_COVER");
  const result = await updateBooks((books) => {
    const book = books.find((b) => b.slug === current.slug);
    if (!book) return { ok: false as const, error: "NOT_FOUND", message: "Book not found." };
    applyCoverInfo(book, info);
    return { ok: true as const, book: serializeBook(book), rawBook: book };
  });
  if (result.ok && "rawBook" in result && result.rawBook) {
    await syncBookToMongo(result.rawBook);
  }
  return publish(result);
}

/** Manually rebuild the live site (same as the automatic rebuild after each change). */
export async function adminPublishSite() {
  await requireAdmin();
  const deploy = await triggerDeploy();
  return { ok: deploy === "triggered" || deploy === "local", deploy };
}

const listOrdersSchema = z
  .object({
    status: z.string().optional(),
    limit: z.number().int().min(1).max(200).optional(),
  })
  .optional();

/** List orders for admin. */
export async function adminListOrders(payload?: { data?: unknown } | unknown) {
  await requireAdmin();
  const data = listOrdersSchema.parse(unwrap(payload) ?? {});
  const limit = data?.limit ?? 50;
  try {
    await connectMongo();
    const filter: Record<string, unknown> = {};
    if (data?.status && data.status !== "all") filter.status = data.status;
    const docs = await OrderModel.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
    if (docs.length > 0) {
      return { ok: true as const, orders: docs.map(serializeOrder), source: "db" as const };
    }
  } catch (e) {
    console.warn("[adminListOrders]", e);
  }

  try {
    const demo = await listDemoOrders({
      status: data?.status && data.status !== "all" ? data.status : undefined,
      limit,
    });
    if (demo.length > 0) {
      return {
        ok: true as const,
        orders: demo.map((o) => ({
          _id: o.orderNumber,
          orderNumber: o.orderNumber,
          status: o.status,
          paymentStatus: o.paymentStatus,
          paymentMethod: o.paymentMethod,
          total: o.total,
          subtotal: o.subtotal,
          shipping: o.shipping,
          discount: o.discount,
          currency: o.currency,
          guestEmail: o.guestEmail,
          guestPhone: o.guestPhone,
          isGuest: o.isGuest,
          items: o.items.map((i) => ({
            bookId: i.bookId,
            title: i.title,
            author: i.author,
            quantity: i.quantity,
            unitPrice: i.unitPrice,
            format: i.format,
          })),
          shippingAddress: o.shippingAddress,
          createdAt: o.createdAt,
          updatedAt: o.updatedAt,
          trackingNumber: o.trackingNumber,
        })),
        source: "demo" as const,
      };
    }
  } catch (e) {
    console.warn("[adminListOrders] demo", e);
  }

  const orders = MOCK_ORDERS.slice(0, limit).map((o) => ({
    _id: o.orderNumber,
    orderNumber: o.orderNumber,
    status: o.status.toLowerCase(),
    paymentStatus: "pending",
    paymentMethod: "cod",
    total: o.total,
    subtotal: o.subtotal,
    shipping: o.shipping,
    discount: 0,
    currency: "PKR",
    guestEmail: "",
    guestPhone: "",
    isGuest: true,
    items: o.items.map((i) => ({
      bookId: "",
      title: i.title,
      author: i.author,
      quantity: i.qty,
      unitPrice: i.price,
      format: i.format.toLowerCase(),
    })),
    shippingAddress: { fullName: "", phone: "", line1: o.shippingAddress, city: "", country: "Pakistan" },
    createdAt: o.date,
    updatedAt: o.date,
    trackingNumber: null as string | null,
  }));
  return { ok: true as const, orders, source: "mock" as const };
}

const updateOrderSchema = z.object({
  orderNumber: z.string().min(1),
  status: z
    .enum(["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"])
    .optional(),
  paymentStatus: z.enum(["pending", "paid", "failed", "refunded"]).optional(),
  trackingNumber: z.string().max(80).optional().nullable(),
});

/** Update order status / tracking. */
export async function adminUpdateOrder(payload: { data?: unknown } | unknown) {
  await requireAdmin();
  const data = updateOrderSchema.parse(unwrap(payload) ?? {});

  try {
    await connectMongo();
    const prev = (await OrderModel.findOne({ orderNumber: data.orderNumber }).lean()) as Record<
      string,
      any
    > | null;
    if (prev) {
      const patch: Record<string, unknown> = { updatedAt: new Date() };
      if (data.status) patch.status = data.status;
      if (data.paymentStatus) patch.paymentStatus = data.paymentStatus;
      if (data.trackingNumber !== undefined) patch.trackingNumber = data.trackingNumber;
      const doc = (await OrderModel.findOneAndUpdate(
        { orderNumber: data.orderNumber },
        { $set: patch },
        { new: true, lean: true },
      )) as Record<string, any> | null;
      if (!doc) return { ok: false as const, error: "NOT_FOUND" };

      if (data.status === "cancelled" && prev.status !== "cancelled") {
        for (const item of prev.items ?? []) {
          await BookModel.updateOne(
            { slug: item.slug },
            { $inc: { stock: item.quantity, sold: -item.quantity } },
          ).catch(() => {});
        }
        try {
          refreshStorefront();
        } catch {
          /* ignore */
        }
      }

      return { ok: true as const, order: serializeOrder(doc) };
    }
  } catch (e) {
    console.warn("[adminUpdateOrder] db", e);
  }

  // Ensure seeded mock orders exist in the demo file so status changes stick
  try {
    const existing = await listDemoOrders({ limit: 200 });
    if (existing.length === 0) {
      const { saveDemoOrder } = await import("@/lib/demo-orders");
      for (const o of MOCK_ORDERS) {
        await saveDemoOrder({
          orderNumber: o.orderNumber,
          status: (String(o.status).toLowerCase() === "shipped"
            ? "shipped"
            : String(o.status).toLowerCase() === "delivered"
              ? "delivered"
              : String(o.status).toLowerCase() === "cancelled"
                ? "cancelled"
                : String(o.status).toLowerCase() === "confirmed"
                  ? "confirmed"
                  : "pending") as DemoOrderStatus,
          paymentStatus: "pending",
          paymentMethod: "cod",
          total: o.total,
          subtotal: o.subtotal,
          shipping: o.shipping,
          discount: 0,
          currency: "PKR",
          guestEmail: "",
          guestPhone: "",
          guestName: "",
          isGuest: true,
          items: o.items.map((i) => ({
            bookId: "",
            title: i.title,
            author: i.author,
            quantity: i.qty,
            unitPrice: i.price,
            format: i.format.toLowerCase(),
          })),
          shippingAddress: {
            fullName: "",
            phone: "",
            line1: o.shippingAddress,
            city: "",
            country: "Pakistan",
          },
          trackingNumber: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }
  } catch (e) {
    console.warn("[adminUpdateOrder] seed demo", e);
  }

  const demoPatch: {
    status?: "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
    paymentStatus?: "pending" | "paid" | "failed" | "refunded";
    trackingNumber?: string | null;
  } = {};
  if (data.status) demoPatch.status = data.status;
  if (data.paymentStatus) demoPatch.paymentStatus = data.paymentStatus;
  if (data.trackingNumber !== undefined) demoPatch.trackingNumber = data.trackingNumber;

  let updated = await updateDemoOrder(data.orderNumber, demoPatch);
  if (!updated) {
    // Create a minimal demo order so the status change still succeeds
    try {
      const { saveDemoOrder } = await import("@/lib/demo-orders");
      await saveDemoOrder({
        orderNumber: data.orderNumber,
        status: (data.status as DemoOrderStatus) || "pending",
        paymentStatus: (data.paymentStatus as "pending" | "paid") || "pending",
        paymentMethod: "cod",
        total: 0,
        subtotal: 0,
        shipping: 0,
        discount: 0,
        currency: "PKR",
        guestEmail: "",
        guestPhone: "",
        guestName: "",
        isGuest: true,
        items: [],
        shippingAddress: {
          fullName: "",
          phone: "",
          line1: "",
          city: "",
          country: "Pakistan",
        },
        trackingNumber: data.trackingNumber ?? null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      updated = await updateDemoOrder(data.orderNumber, demoPatch);
    } catch (e) {
      console.warn("[adminUpdateOrder] create demo", e);
    }
  }
  if (!updated) return { ok: false as const, error: "NOT_FOUND" };
  return {
    ok: true as const,
    order: {
      _id: updated.orderNumber,
      orderNumber: updated.orderNumber,
      status: updated.status,
      paymentStatus: updated.paymentStatus,
      paymentMethod: updated.paymentMethod,
      total: updated.total,
      items: updated.items,
      trackingNumber: updated.trackingNumber,
      guestEmail: updated.guestEmail,
      createdAt: updated.createdAt,
    },
  };
}

type DemoOrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";

/** Dashboard stats (books from books.json, orders from MongoDB when it is reachable). */
export async function adminDashboardStats() {
  await requireAdmin();
  const books = await loadBooks();
  const bookStats = { books: books.length, lowStock: books.filter((b) => b.stock <= 5).length };
  try {
    await connectMongo();
    const [orderCount, revenueAgg, recentOrders] = await Promise.all([
      OrderModel.countDocuments(),
      OrderModel.aggregate([
        { $match: { status: { $ne: "cancelled" } } },
        { $group: { _id: null, total: { $sum: "$total" } } },
      ]),
      OrderModel.find().sort({ createdAt: -1 }).limit(5).lean(),
    ]);
    return {
      ok: true as const,
      stats: { ...bookStats, orders: orderCount, revenuePkr: revenueAgg[0]?.total ?? 0 },
      recentOrders: recentOrders.map(serializeOrder),
      source: "db" as const,
    };
  } catch {
    return {
      ok: true as const,
      stats: {
        ...bookStats,
        orders: MOCK_ORDERS.length,
        revenuePkr: MOCK_ORDERS.reduce((sum, o) => sum + o.total, 0),
      },
      recentOrders: [],
      source: "mock" as const,
    };
  }
}

/** List categories (for the book form): synced with CategoryModel + live counts. */
export async function adminListCategories() {
  await requireAdmin();
  const books = await loadBooks();
  try {
    await connectMongo();
    let cats = await CategoryModel.find().sort({ order: 1 }).lean();
    if (cats.length === 0) {
      for (const c of CATEGORIES) {
        await CategoryModel.findOneAndUpdate(
          { slug: c.slug },
          {
            slug: c.slug,
            name: c.name,
            tagline: c.tagline,
            description: c.description,
            seoIntro: c.seoIntro,
            featured: c.featured,
            order: c.order,
            tones: c.tones,
            subcategories: c.subcategories,
            relatedSlugs: c.relatedSlugs,
          },
          { upsert: true },
        );
      }
      cats = await CategoryModel.find().sort({ order: 1 }).lean();
    }
    return {
      ok: true as const,
      categories: cats.map((c) => ({
        slug: c.slug,
        name: c.name,
        order: c.order ?? 0,
        featured: Boolean(c.featured),
        count: books.filter((b) => b.category === c.slug).length,
      })),
    };
  } catch {
    let local = await localListCategories();
    if (local.length === 0) {
      local = CATEGORIES.map((c, i) => ({
        slug: c.slug,
        name: c.name,
        order: c.order ?? i,
        featured: Boolean(c.featured),
      }));
      await localSaveCategories(local);
    }
    return {
      ok: true as const,
      categories: local.map((c) => ({
        slug: c.slug,
        name: c.name,
        order: c.order,
        featured: c.featured,
        count: books.filter((b) => b.category === c.slug).length,
      })),
    };
  }
}

export async function adminCreateCategory(payload: { name: string }) {
  await requireAdmin();
  const name = z.string().trim().min(1).max(80).parse(payload.name);
  const slug = slugify(name);
  try {
    await connectMongo();
    const existing = await CategoryModel.findOne({ slug }).lean();
    if (existing) return failure("Category already exists");
    const count = await CategoryModel.countDocuments();
    await CategoryModel.create({ slug, name, order: count + 1, featured: false });
    refreshStorefront();
    return adminListCategories();
  } catch (e) {
    console.warn("[adminCreateCategory]", e);
    const existing = await localListCategories();
    if (existing.some((c) => c.slug === slug)) return failure("Category already exists");
    await localUpsertCategory({ slug, name, order: existing.length + 1, featured: false });
    refreshStorefront();
    return adminListCategories();
  }
}

export async function adminToggleCategoryFeatured(payload: { slug: string }) {
  await requireAdmin();
  try {
    await connectMongo();
    const cat = await CategoryModel.findOne({ slug: payload.slug });
    if (!cat) return failure("Category not found");
    cat.featured = !cat.featured;
    await cat.save();
    refreshStorefront();
    return adminListCategories();
  } catch (e) {
    console.warn("[adminToggleCategoryFeatured]", e);
    // seed local from static if empty
    let cats = await localListCategories();
    if (cats.length === 0) {
      cats = CATEGORIES.map((c, i) => ({ slug: c.slug, name: c.name, order: c.order ?? i, featured: Boolean(c.featured) }));
      await localSaveCategories(cats);
    }
    const updated = await localToggleCategoryFeatured(payload.slug);
    if (!updated) return failure("Category not found");
    refreshStorefront();
    return adminListCategories();
  }
}

export async function adminDeleteCategory(payload: { slug: string }) {
  await requireAdmin();
  try {
    await connectMongo();
    await CategoryModel.deleteOne({ slug: payload.slug });
    refreshStorefront();
    return adminListCategories();
  } catch (e) {
    console.warn("[adminDeleteCategory]", e);
    await localDeleteCategory(payload.slug);
    refreshStorefront();
    return adminListCategories();
  }
}

export async function adminListCustomers() {
  await requireAdmin();
  try {
    await connectMongo();
    const users = await UserModel.find({ role: "customer" }).sort({ createdAt: -1 }).limit(100).lean();
    const orderStats = await OrderModel.aggregate([
      { $match: { userId: { $ne: null } } },
      { $group: { _id: "$userId", orders: { $sum: 1 }, spent: { $sum: "$total" } } },
    ]);
    const map = new Map(orderStats.map((s) => [String(s._id), s]));
    return {
      ok: true as const,
      customers: users.map((u) => {
        const st = map.get(String(u._id));
        return {
          id: String(u._id),
          name: u.name,
          email: u.email,
          orders: st?.orders ?? 0,
          spent: st?.spent ?? 0,
          note: "",
        };
      }),
    };
  } catch {
    return { ok: true as const, customers: [] };
  }
}

export async function adminListCoupons() {
  await requireAdmin();
  try {
    await connectMongo();
    let docs = await CouponModel.find().sort({ createdAt: -1 }).lean();
    if (docs.length === 0) {
      for (const c of ADMIN_COUPONS) {
        const numVal = Number(c.value.replace(/[^0-9.]/g, "")) || 0;
        const maxPart = Number(c.uses.split("/")[1]?.replace(/[^0-9]/g, "")) || 500;
        await CouponModel.findOneAndUpdate(
          { code: c.code },
          {
            code: c.code,
            discountType: c.type.toLowerCase() === "percent" ? "percent" : "fixed",
            discountValue: numVal,
            minimumSpendPkr: c.minSpend,
            maximumUses: maxPart,
            active: c.active,
          },
          { upsert: true },
        );
      }
      docs = await CouponModel.find().sort({ createdAt: -1 }).lean();
    }
    const usageAgg = await OrderModel.aggregate([
      { $match: { couponCode: { $ne: null }, status: { $ne: "cancelled" } } },
      { $group: { _id: "$couponCode", used: { $sum: 1 } } },
    ]);
    const usedMap = new Map(usageAgg.map((u) => [String(u._id).toUpperCase(), Number(u.used)]));
    return {
      ok: true as const,
      coupons: docs.map((d) => ({
        code: d.code,
        type: d.discountType as "percent" | "fixed",
        value: d.discountValue,
        minSpend: d.minimumSpendPkr,
        used: usedMap.get(d.code.toUpperCase()) ?? 0,
        maxUses: d.maximumUses,
        active: Boolean(d.active),
      })),
    };
  } catch (e) {
    console.warn("[adminListCoupons]", e);
    let coupons = await localListCoupons();
    if (coupons.length === 0) {
      // Seed with the same codes checkout accepts (PKR amounts)
      coupons = [
        { code: "READ10", type: "percent" as const, value: 10, minSpend: 2000, used: 0, maxUses: 500, active: true },
        { code: "BOOK500", type: "fixed" as const, value: 500, minSpend: 3500, used: 0, maxUses: 300, active: true },
        { code: "WELCOME10", type: "percent" as const, value: 10, minSpend: 1500, used: 0, maxUses: 1000, active: true },
        { code: "AUTUMN15", type: "percent" as const, value: 15, minSpend: 2500, used: 0, maxUses: 200, active: true },
        { code: "BOOKCLUB20", type: "percent" as const, value: 20, minSpend: 4000, used: 0, maxUses: 50, active: true },
      ];
      await localSaveCoupons(coupons);
    }
    return { ok: true as const, coupons };
  }
}

export async function adminCreateCoupon(payload: { code: string; value: number; minSpend: number; type?: "percent" | "fixed" }) {
  await requireAdmin();
  const code = z.string().trim().min(2).max(40).parse(payload.code).toUpperCase();
  try {
    await connectMongo();
    const exists = await CouponModel.findOne({ code }).lean();
    if (exists) return failure("Coupon already exists");
    await CouponModel.create({
      code,
      discountType: payload.type ?? (payload.value <= 100 ? "percent" : "fixed"),
      discountValue: Math.max(1, payload.value),
      minimumSpendPkr: Math.max(0, payload.minSpend),
      maximumUses: 200,
      active: true,
    });
    return adminListCoupons();
  } catch (e) {
    console.warn("[adminCreateCoupon]", e);
    const existing = await localListCoupons();
    if (existing.some((c) => c.code === code)) return failure("Coupon already exists");
    await localUpsertCoupon({
      code,
      type: payload.type ?? (payload.value <= 100 ? "percent" : "fixed"),
      value: Math.max(1, payload.value),
      minSpend: Math.max(0, payload.minSpend),
      used: 0,
      maxUses: 200,
      active: true,
    });
    return adminListCoupons();
  }
}

export async function adminToggleCoupon(payload: { code: string }) {
  await requireAdmin();
  try {
    await connectMongo();
    const doc = await CouponModel.findOne({ code: payload.code.toUpperCase() });
    if (!doc) return failure("Coupon not found");
    doc.active = !doc.active;
    await doc.save();
    return adminListCoupons();
  } catch (e) {
    console.warn("[adminToggleCoupon]", e);
    const updated = await localToggleCoupon(payload.code);
    if (!updated) return failure("Coupon not found");
    return adminListCoupons();
  }
}

export async function adminDeleteCoupon(payload: { code: string }) {
  await requireAdmin();
  try {
    await connectMongo();
    await CouponModel.deleteOne({ code: payload.code.toUpperCase() });
    return adminListCoupons();
  } catch (e) {
    console.warn("[adminDeleteCoupon]", e);
    await localDeleteCoupon(payload.code);
    return adminListCoupons();
  }
}

export async function adminListReviews() {
  await requireAdmin();
  try {
    await connectMongo();
    let docs = await ReviewModel.find().sort({ createdAt: -1 }).lean();
    if (docs.length === 0) {
      for (const r of ADMIN_REVIEWS) {
        await ReviewModel.create({
          bookTitle: r.book,
          authorName: r.reader,
          rating: r.rating,
          text: r.text,
          status: r.status.toLowerCase() as "pending" | "approved" | "hidden",
        });
      }
      docs = await ReviewModel.find().sort({ createdAt: -1 }).lean();
    }
    return {
      ok: true as const,
      reviews: docs.map((r) => ({
        id: String(r._id),
        bookTitle: r.bookTitle,
        author: r.authorName,
        rating: r.rating,
        text: r.text,
        status: (r.status === "approved" ? "Approved" : r.status === "hidden" ? "Hidden" : "Pending") as "Pending" | "Approved" | "Hidden",
      })),
    };
  } catch (e) {
    console.warn("[adminListReviews]", e);
    let reviews = await localListReviews();
    if (reviews.length === 0) {
      reviews = ADMIN_REVIEWS.map((r, i) => ({
        id: `local-review-${i}`,
        bookTitle: r.book,
        author: r.reader,
        rating: r.rating,
        text: r.text,
        status: (r.status === "Approved" ? "Approved" : r.status === "Hidden" ? "Hidden" : "Pending") as "Pending" | "Approved" | "Hidden",
      }));
      await localSaveReviews(reviews);
    }
    return { ok: true as const, reviews };
  }
}

export async function adminUpdateReviewStatus(payload: { id: string; status: "approved" | "hidden" | "pending" }) {
  await requireAdmin();
  try {
    await connectMongo();
    await ReviewModel.findByIdAndUpdate(payload.id, { $set: { status: payload.status } });
    refreshStorefront();
    return adminListReviews();
  } catch (e) {
    console.warn("[adminUpdateReviewStatus]", e);
    const label = payload.status === "approved" ? "Approved" : payload.status === "hidden" ? "Hidden" : "Pending";
    await localUpdateReviewStatus(payload.id, label);
    refreshStorefront();
    return adminListReviews();
  }
}

export async function adminDeleteReview(payload: { id: string }) {
  await requireAdmin();
  try {
    await connectMongo();
    await ReviewModel.findByIdAndDelete(payload.id);
    refreshStorefront();
    return adminListReviews();
  } catch (e) {
    console.warn("[adminDeleteReview]", e);
    await localDeleteReview(payload.id);
    refreshStorefront();
    return adminListReviews();
  }
}

export async function adminListMessages() {
  await requireAdmin();
  try {
    await connectMongo();
    const docs = await ContactMessageModel.find().sort({ createdAt: -1 }).limit(100).lean();
    return {
      ok: true as const,
      messages: docs.map((m) => ({
        id: String(m._id),
        kind: m.topic || "Contact",
        from: `${m.name} (${m.email})`,
        subject: m.message,
        date: m.createdAt ? new Date(m.createdAt).toLocaleDateString("en-PK") : "",
        status: m.status,
      })),
    };
  } catch (e) {
    console.warn("[adminListMessages]", e);
    return { ok: true as const, messages: await localListMessages() };
  }
}

export async function adminUpdateMessageStatus(payload: { id: string; status: "new" | "replied" | "archived" }) {
  await requireAdmin();
  try {
    await connectMongo();
    await ContactMessageModel.findByIdAndUpdate(payload.id, { $set: { status: payload.status } });
    return adminListMessages();
  } catch (e) {
    console.warn("[adminUpdateMessageStatus]", e);
    await localUpdateMessageStatus(payload.id, payload.status);
    return adminListMessages();
  }
}

export async function adminDeleteMessage(payload: { id: string }) {
  await requireAdmin();
  try {
    await connectMongo();
    await ContactMessageModel.findByIdAndDelete(payload.id);
    return adminListMessages();
  } catch (e) {
    console.warn("[adminDeleteMessage]", e);
    await localDeleteMessage(payload.id);
    return adminListMessages();
  }
}

export async function adminGetStoreSettings() {
  await requireAdmin();
  try {
    await connectMongo();
    const docs = await StoreSettingModel.find().lean();
    const map = new Map(docs.map((d) => [d.key, d.value]));
    return {
      ok: true as const,
      announcement:
        typeof map.get("announcement") === "string"
          ? String(map.get("announcement"))
          : `Free delivery on orders over Rs. ${FREE_SHIPPING_OVER.toLocaleString("en-PK")} · Dispatched within 24 hours`,
      freeShipping: String(map.get("freeShippingOver") ?? FREE_SHIPPING_OVER),
      codFee: String(map.get("codFee") ?? 0),
    };
  } catch (e) {
    console.warn("[adminGetStoreSettings]", e);
    const s = await localGetSettings();
    return { ok: true as const, ...s };
  }
}

export async function adminSaveStoreSettings(payload: { announcement?: string; freeShipping?: string; codFee?: string }) {
  await requireAdmin();
  try {
    await connectMongo();
    if (payload.announcement !== undefined) {
      await StoreSettingModel.findOneAndUpdate(
        { key: "announcement" },
        { $set: { value: payload.announcement.trim() } },
        { upsert: true },
      );
    }
    if (payload.freeShipping !== undefined) {
      const v = Math.max(0, Math.round(Number(payload.freeShipping) || 0));
      await StoreSettingModel.findOneAndUpdate(
        { key: "freeShippingOver" },
        { $set: { value: v } },
        { upsert: true },
      );
    }
    if (payload.codFee !== undefined) {
      const v = Math.max(0, Math.round(Number(payload.codFee) || 0));
      await StoreSettingModel.findOneAndUpdate(
        { key: "codFee" },
        { $set: { value: v } },
        { upsert: true },
      );
    }
    refreshStorefront();
    return adminGetStoreSettings();
  } catch (e) {
    console.warn("[adminSaveStoreSettings]", e);
    const patch: { announcement?: string; freeShipping?: string; codFee?: string } = {};
    if (payload.announcement !== undefined) patch.announcement = payload.announcement.trim();
    if (payload.freeShipping !== undefined) {
      patch.freeShipping = String(Math.max(0, Math.round(Number(payload.freeShipping) || 0)));
    }
    if (payload.codFee !== undefined) {
      patch.codFee = String(Math.max(0, Math.round(Number(payload.codFee) || 0)));
    }
    await localSaveSettings(patch);
    refreshStorefront();
    return adminGetStoreSettings();
  }
}

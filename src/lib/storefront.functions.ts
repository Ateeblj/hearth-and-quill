"use server";

import { z } from "zod";
import { connectMongo } from "@/lib/mongodb";
import { ContactMessageModel, OrderModel, ReviewModel, StoreSettingModel } from "@/lib/models";
import { getSession } from "@/lib/auth/actions";
import { FREE_SHIPPING_OVER } from "@/lib/constants";

export type PublicStoreSettings = {
  announcement: string;
  freeShippingOver: number;
  codFee: number;
};

export async function getPublicStoreSettings(): Promise<PublicStoreSettings> {
  const defaults: PublicStoreSettings = {
    announcement: `Free delivery on orders over Rs. ${FREE_SHIPPING_OVER.toLocaleString("en-PK")} · Dispatched within 24 hours`,
    freeShippingOver: FREE_SHIPPING_OVER,
    codFee: 0,
  };
  try {
    await connectMongo();
    const docs = await StoreSettingModel.find({
      key: { $in: ["announcement", "freeShippingOver", "codFee"] },
    }).lean();
    for (const d of docs) {
      if (d.key === "announcement" && typeof d.value === "string" && d.value.trim()) {
        defaults.announcement = d.value;
      }
      if (d.key === "freeShippingOver" && typeof d.value === "number" && d.value >= 0) {
        defaults.freeShippingOver = d.value;
      }
      if (d.key === "codFee" && typeof d.value === "number" && d.value >= 0) {
        defaults.codFee = d.value;
      }
    }
  } catch {
    /* fallback to defaults */
  }
  return defaults;
}

const contactSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(80),
  email: z.string().trim().email("Valid email is required").max(200),
  topic: z.string().trim().max(80).default("General"),
  message: z.string().trim().min(5, "Please write a message").max(2000),
});

export async function submitContactMessage(data: {
  name: string;
  email: string;
  topic?: string;
  message: string;
}) {
  const parsed = contactSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid input." };
  }
  try {
    await connectMongo();
    await ContactMessageModel.create({
      name: parsed.data.name,
      email: parsed.data.email,
      topic: parsed.data.topic || "General",
      message: parsed.data.message,
      status: "new",
    });
    return { ok: true as const };
  } catch (e) {
    console.error("[submitContactMessage]", e);
    return { ok: false as const, error: "Could not send message right now." };
  }
}

const reviewSchema = z.object({
  bookSlug: z.string().trim().min(1).max(200),
  bookTitle: z.string().trim().min(1).max(200),
  rating: z.number().int().min(1).max(5),
  text: z.string().trim().min(5, "Please write a short review").max(1500),
});

export async function submitBookReview(data: {
  bookSlug: string;
  bookTitle: string;
  rating: number;
  text: string;
}) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Please sign in to leave a review." };
  const parsed = reviewSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Invalid review." };
  }
  try {
    await connectMongo();
    await ReviewModel.create({
      bookSlug: parsed.data.bookSlug,
      bookTitle: parsed.data.bookTitle,
      authorName: session.name,
      rating: parsed.data.rating,
      text: parsed.data.text,
      verified: Boolean(await OrderModel.exists({ userId: session.userId, "lines.slug": parsed.data.bookSlug, status: { $ne: "cancelled" } })),
      status: "pending",
    });
    return { ok: true as const, message: "Thank you! Your review is awaiting approval." };
  } catch (e) {
    console.error("[submitBookReview]", e);
    return { ok: false as const, error: "Could not submit review." };
  }
}

export async function listApprovedReviews(limit = 6) {
  await connectMongo();
  const docs = await ReviewModel.find({ status: "approved" }).sort({ createdAt: -1 }).limit(Math.min(limit, 100)).lean();
  return docs.map((d) => ({ id: String(d._id), book: String(d.bookTitle), author: String(d.authorName), rating: Number(d.rating), text: String(d.text) }));
}

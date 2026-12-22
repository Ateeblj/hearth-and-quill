"use server";

import { z } from "zod";
import { connectMongo } from "./mongodb";
import { OrderModel } from "./models";

const schema = z.object({
    reference: z.string().trim().min(3).max(80),
    contact: z.string().trim().min(5).max(120),
});

/** Last 10 digits, so 03001234567 and +92 300 1234567 match. */
const phoneKey = (v: string) => v.replace(/\D/g, "").slice(-10);

/**
 * Guest parcel tracking. Needs the order ID (or tracking number) AND the email or phone used at
 * checkout, because order IDs are short enough to guess. Returns no name or address.
 */
export async function trackOrder(input: { reference: string; contact: string }) {
    const parsed = schema.safeParse(input);
    if (!parsed.success) return { ok: false as const, message: "Enter your order ID and email or phone." };
    const ref = parsed.data.reference.replace(/^#/, "");
    const contact = parsed.data.contact.toLowerCase();
    const notFound = { ok: false as const, message: "No order matches those details. Please check and try again." };

    try {
        await connectMongo();
        const refs = [ref, ref.toUpperCase()];
        const o = (await OrderModel.findOne({
            $or: [{ orderNumber: { $in: refs } }, { trackingNumber: { $in: refs } }],
        }).lean()) as Record<string, any> | null;
        if (!o) return notFound;

        const emailOk = String(o.guestEmail || "").toLowerCase() === contact;
        const phone = phoneKey(contact);
        const phoneOk =
            phone.length === 10 && [o.guestPhone, o.shippingAddress?.phone].some((p) => phoneKey(String(p || "")) === phone);
        if (!emailOk && !phoneOk) return notFound;

        return {
            ok: true as const,
            order: {
                orderNumber: String(o.orderNumber),
                status: String(o.status),
                trackingNumber: String(o.trackingNumber || ""),
                total: Number(o.total),
                placedAt: o.createdAt ? new Date(o.createdAt).toISOString() : "",
                items: (o.items || []).map((i: any) => `${i.title} × ${i.quantity}`) as string[],
            },
        };
    } catch (e) {
        console.warn("[trackOrder]", e);
        return { ok: false as const, message: "Tracking is unavailable right now. Please try again shortly." };
    }
}
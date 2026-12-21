"use server";

import { z } from "zod";
import { connectMongo } from "@/lib/mongodb";
import { OrderModel } from "@/lib/models";
import { retrieveStripePaymentIntent } from "./stripe";
import { verifyEasypaisaCallback } from "./easypaisa";

function unwrap<T>(payload: { data?: T } | T): T {
  if (payload && typeof payload === "object" && "data" in (payload as object)) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

const stripeSchema = z.object({
  orderNumber: z.string().min(1),
  paymentIntentId: z.string().min(1),
});

/** Client confirms Stripe payment succeeded (or mock confirm). */
export async function confirmStripePayment(payload: { data?: unknown } | unknown) {
  const data = stripeSchema.parse(unwrap(payload));
  await connectMongo();
  const order = await OrderModel.findOne({ orderNumber: data.orderNumber });
  if (!order) return { ok: false as const, error: "ORDER_NOT_FOUND" };

  const pi = await retrieveStripePaymentIntent(data.paymentIntentId);
  if (!pi) return { ok: false as const, error: "PAYMENT_NOT_FOUND" };

  const paid = pi.status === "succeeded" || data.paymentIntentId.startsWith("pi_mock_");
  if (!paid) {
    return { ok: false as const, error: "NOT_PAID", status: pi.status };
  }

  order.paymentStatus = "paid";
  order.paymentIntentId = data.paymentIntentId;
  order.transactionId = data.paymentIntentId;
  if (order.status === "pending") order.status = "confirmed";
  await order.save();

  return { ok: true as const, orderNumber: order.orderNumber, paymentStatus: "paid" as const };
}

const easypaisaSchema = z.object({
  orderNumber: z.string().min(1),
  reference: z.string().optional(),
  status: z.string().optional(),
});

/** EasyPaisa sandbox/client confirm (production should use IPN webhook). */
export async function confirmEasypaisaPayment(payload: { data?: unknown } | unknown) {
  const data = easypaisaSchema.parse(unwrap(payload));
  await connectMongo();
  const order = await OrderModel.findOne({ orderNumber: data.orderNumber });
  if (!order) return { ok: false as const, error: "ORDER_NOT_FOUND" };

  const verified = verifyEasypaisaCallback({
    orderNumber: data.orderNumber,
    reference: data.reference,
    status: data.status ?? "paid",
  });

  if (!verified.paid) {
    return { ok: false as const, error: "NOT_PAID" };
  }

  order.paymentStatus = "paid";
  order.transactionId = verified.reference || data.reference || order.transactionId;
  if (order.status === "pending") order.status = "confirmed";
  await order.save();

  return { ok: true as const, orderNumber: order.orderNumber, paymentStatus: "paid" as const };
}

/** List available payment methods (for UI). */
export async function getPaymentMethods() {
  const { PAYMENT_METHODS } = await import("./methods");
  return {
    methods: PAYMENT_METHODS.map((m) => ({
      ...m,
      live:
        m.id === "cod"
          ? true
          : m.id === "stripe"
            ? Boolean(process.env.STRIPE_SECRET_KEY)
            : Boolean(process.env.EASYPAISA_STORE_ID),
    })),
  };
}

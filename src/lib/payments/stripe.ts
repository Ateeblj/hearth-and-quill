/**
 * Stripe payments (PaymentIntents).
 *
 * Requires STRIPE_SECRET_KEY. Optional STRIPE_WEBHOOK_SECRET for webhooks.
 * Amounts are in PKR (2-decimal currency in Stripe — smallest unit is paisa, amount * 100).
 */
import type { InitiatePaymentInput, InitiatePaymentResult } from "./types";

function getSecret(): string | null {
  return process.env.STRIPE_SECRET_KEY || null;
}

export function isStripeConfigured(): boolean {
  return Boolean(getSecret());
}

export async function initiateStripePayment(
  input: InitiatePaymentInput,
): Promise<InitiatePaymentResult> {
  const secret = getSecret();
  const amount = Math.round(input.totalPkr);

  if (amount < 50) {
    // Stripe minimums vary; keep a sensible floor for PKR bookstore orders
    return {
      ok: false,
      error: "INVALID_AMOUNT",
      message: "Order total is too low for card payment.",
    };
  }

  // --- Mock when Stripe not configured ---
  if (!secret) {
    const ref = `pi_mock_${input.orderNumber.replace(/[^a-zA-Z0-9]/g, "")}`;
    console.log(`[stripe:mock] PaymentIntent for ${input.orderNumber} Rs.${amount} → ${ref}`);
    return {
      ok: true,
      method: "stripe",
      status: "awaiting_payment",
      clientSecret: `${ref}_secret_mock`,
      reference: ref,
      message: "Stripe sandbox mode: use test card flow or confirm endpoint.",
    };
  }

  try {
    const body = new URLSearchParams();
    body.set("amount", String(Math.round(amount * 100))); // Stripe expects smallest currency unit (paisa)
    body.set("currency", (input.currency || "pkr").toLowerCase());
    body.set("automatic_payment_methods[enabled]", "true");
    body.set("metadata[orderNumber]", input.orderNumber);
    body.set("metadata[orderId]", input.orderId);
    body.set("receipt_email", input.customer.email);
    body.set("description", `Hearth & Quill order ${input.orderNumber}`);
    if (input.returnUrl) {
      body.set("return_url", input.returnUrl);
    }

    const res = await fetch("https://api.stripe.com/v1/payment_intents", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[stripe] create PaymentIntent failed", res.status, errText);
      return {
        ok: false,
        error: "STRIPE_API",
        message: "Card payment could not be started. Try another method.",
      };
    }

    const pi = (await res.json()) as {
      id: string;
      client_secret: string;
      status: string;
    };

    return {
      ok: true,
      method: "stripe",
      status: "awaiting_payment",
      clientSecret: pi.client_secret,
      reference: pi.id,
      message: "Complete card payment.",
    };
  } catch (err) {
    console.error("[stripe]", err);
    return {
      ok: false,
      error: "STRIPE_NETWORK",
      message: "Could not reach Stripe. Please try again.",
    };
  }
}

export async function retrieveStripePaymentIntent(
  paymentIntentId: string,
): Promise<{ status: string; orderNumber?: string } | null> {
  const secret = getSecret();
  if (!secret) {
    if (paymentIntentId.startsWith("pi_mock_")) {
      return { status: "succeeded", orderNumber: paymentIntentId.replace("pi_mock_", "") };
    }
    return null;
  }

  const res = await fetch(`https://api.stripe.com/v1/payment_intents/${paymentIntentId}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  if (!res.ok) return null;
  const pi = (await res.json()) as {
    status: string;
    metadata?: { orderNumber?: string };
  };
  return { status: pi.status, orderNumber: pi.metadata?.orderNumber };
}

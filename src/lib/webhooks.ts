/**
 * Outbound webhooks (e.g. n8n automation triggers).
 * Best-effort delivery with a short timeout so checkout and admin actions are never blocked.
 */

export type OrderConfirmationWebhookPayload = {
  email: string;
  name: string;
  book: string;
  price: number;
  orderId: string;
};

export type NewBookWebhookPayload = {
  title: string;
  author: string;
  price: number;
  category: string;
  slug: string;
  isbn?: string;
  stock?: number;
};

export type AbandonedCartWebhookPayload = {
  email: string;
  name: string;
  book: string;
  subtotal: number;
  itemCount: number;
  cartUrl?: string;
};

export function formatBookSummary(
  items: Array<{ title?: string | null; quantity?: number | null }>,
): string {
  const parts = items
    .map((item) => {
      const title = item.title?.trim() || "Book";
      const qty = Number(item.quantity ?? 1);
      return qty > 1 ? `${title} (x${qty})` : title;
    })
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Book";
}

async function postWebhook(
  url: string | undefined,
  envName: string,
  label: string,
  payload: unknown,
): Promise<{ sent: boolean; status?: number; reason?: string }> {
  const target = url?.trim();
  if (!target) {
    return { sent: false, reason: `${envName} is not configured` };
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const secret = process.env.N8N_WEBHOOK_SECRET?.trim();
  if (secret) {
    headers["X-Webhook-Secret"] = secret;
  }

  try {
    const res = await fetch(target, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.warn(`[webhook] n8n ${label} returned ${res.status}`);
      return { sent: false, status: res.status, reason: `HTTP ${res.status}` };
    }

    return { sent: true, status: res.status };
  } catch (err) {
    console.warn(
      `[webhook] n8n ${label} failed:`,
      err instanceof Error ? err.message : err,
    );
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "Network error",
    };
  }
}

export function sendOrderConfirmationWebhook(payload: OrderConfirmationWebhookPayload) {
  return postWebhook(
    process.env.N8N_ORDER_WEBHOOK_URL,
    "N8N_ORDER_WEBHOOK_URL",
    "order confirmation",
    payload,
  );
}

export function sendNewBookWebhook(payload: NewBookWebhookPayload) {
  return postWebhook(
    process.env.N8N_NEW_BOOK_WEBHOOK_URL,
    "N8N_NEW_BOOK_WEBHOOK_URL",
    "new book",
    payload,
  );
}

export function sendAbandonedCartWebhook(payload: AbandonedCartWebhookPayload) {
  return postWebhook(
    process.env.N8N_ABANDONED_CART_WEBHOOK_URL,
    "N8N_ABANDONED_CART_WEBHOOK_URL",
    "abandoned cart",
    payload,
  );
}

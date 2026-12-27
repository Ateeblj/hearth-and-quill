import { NextResponse } from "next/server";
import { z } from "zod";
import { sendAbandonedCartWebhook } from "@/lib/webhooks";

const abandonedCartWebhookSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1),
  book: z.string().min(1),
  subtotal: z.number().nonnegative(),
  itemCount: z.number().int().positive(),
  cartUrl: z.string().optional(),
});

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "/api/webhooks/abandoned-cart",
    n8nConfigured: Boolean(process.env.N8N_ABANDONED_CART_WEBHOOK_URL?.trim()),
  });
}

export async function POST(req: Request) {
  const expectedSecret = process.env.N8N_WEBHOOK_SECRET?.trim();
  if (expectedSecret) {
    const provided = req.headers.get("x-webhook-secret")?.trim();
    if (provided !== expectedSecret) {
      return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = abandonedCartWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = await sendAbandonedCartWebhook(parsed.data);
  if (!result.sent) {
    return NextResponse.json({ ok: false, ...result }, { status: result.status ?? 502 });
  }

  return NextResponse.json({ ok: true, ...result });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { sendNewBookWebhook } from "@/lib/webhooks";

const newBookWebhookSchema = z.object({
  title: z.string().min(1),
  author: z.string().min(1),
  price: z.number().nonnegative(),
  category: z.string().min(1),
  slug: z.string().min(1),
  isbn: z.string().optional(),
  stock: z.number().int().nonnegative().optional(),
});

export async function GET() {
  return NextResponse.json({
    ok: true,
    endpoint: "/api/webhooks/new-book",
    n8nConfigured: Boolean(process.env.N8N_NEW_BOOK_WEBHOOK_URL?.trim()),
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

  const parsed = newBookWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = await sendNewBookWebhook(parsed.data);
  if (!result.sent) {
    return NextResponse.json({ ok: false, ...result }, { status: result.status ?? 502 });
  }

  return NextResponse.json({ ok: true, ...result });
}

import { NextResponse, type NextRequest } from "next/server";

/**
 * Keeps /admin private. Runs before the page is sent:
 *   - not signed in      -> sent to the login page
 *   - signed in, not admin -> shown the normal "page not found" (so customers can't even tell /admin exists)
 *   - admin              -> allowed through
 * (Every admin action also re-checks the admin role on the server, so this is a second lock, not the only one.)
 */

const COOKIE_NAME = "hq_session"; // same cookie as src/lib/auth/session.ts

function secret(): string | null {
  const s = process.env.SESSION_SECRET || process.env.MONGODB_URI;
  if (s) return s.slice(0, 64);
  // session.ts falls back to a public dev secret; never trust that on a live site
  return process.env.NODE_ENV === "production" ? null : "dev-hearth-quill-session-secret-change-me";
}

function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const buf = new ArrayBuffer(bin.length);
  const view = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) view[i] = bin.charCodeAt(i);
  return view;
}

async function adminRole(token: string | undefined): Promise<"admin" | "other" | "none"> {
  const key = secret();
  if (!token || !token.includes(".") || !key) return "none";
  const dot = token.indexOf(".");
  const payloadB64 = token.slice(0, dot);
  try {
    const hmac = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("HMAC", hmac, fromB64url(token.slice(dot + 1)), new TextEncoder().encode(payloadB64));
    if (!ok) return "none";
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(payloadB64))) as { exp?: number; role?: string };
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return "none";
    return payload.role === "admin" ? "admin" : "other";
  } catch {
    return "none";
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const role = await adminRole(req.cookies.get(COOKIE_NAME)?.value);

  if (pathname.startsWith("/account")) {
    if (role === "none") {
      const loginUrl = new URL("/login", req.url);
      loginUrl.searchParams.set("redirect", pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  if (role === "admin") return NextResponse.next();
  if (role === "none") {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }
  return NextResponse.rewrite(new URL("/404", req.url), { status: 404 });
}

export const config = { matcher: ["/admin", "/admin/:path*", "/account", "/account/:path*"] };

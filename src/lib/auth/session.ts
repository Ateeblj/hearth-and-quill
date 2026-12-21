/**
 * Simple signed session cookie for Hearth & Quill.
 * Cookie value: base64url(payload).signature
 * Payload: { userId, email, role, exp }
 * Uses Web Crypto API (compatible with Next.js / Edge / Webpack).
 */

const COOKIE_NAME = "hq_session";
const MAX_AGE_SEC = 60 * 60 * 24 * 14; // 14 days

function getSecret(): string {
  const secret = process.env.SESSION_SECRET || process.env.MONGODB_URI || "dev-hearth-quill-session-secret-change-me";
  return secret.slice(0, 64);
}

/** Import HMAC key from raw secret bytes (Web Crypto, available everywhere). */
async function getHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(getSecret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

function bufToB64url(buf: ArrayBuffer): string {
  return Buffer.from(buf).toString("base64url");
}

async function signAsync(payloadB64: string): Promise<string> {
  const key = await getHmacKey();
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payloadB64));
  return bufToB64url(sig);
}

export type SessionPayload = {
  userId: string;
  email: string;
  role: "customer" | "admin";
  name: string;
  exp: number;
};

function b64url(data: string | Buffer): string {
  const buf = typeof data === "string" ? Buffer.from(data, "utf8") : data;
  return buf.toString("base64url");
}

export async function createSessionToken(user: {
  _id: string;
  email: string;
  role: "customer" | "admin";
  name: string;
}): Promise<string> {
  const payload: SessionPayload = {
    userId: user._id,
    email: user.email,
    role: user.role,
    name: user.name,
    exp: Math.floor(Date.now() / 1000) + MAX_AGE_SEC,
  };
  const payloadB64 = b64url(JSON.stringify(payload));
  const sig = await signAsync(payloadB64);
  return `${payloadB64}.${sig}`;
}

export async function verifySessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const dotIdx = token.indexOf(".");
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!payloadB64 || !sig) return null;

  try {
    const key = await getHmacKey();
    const sigBuf = Buffer.from(sig, "base64url");
    const valid = await crypto.subtle.verify("HMAC", key, sigBuf, new TextEncoder().encode(payloadB64));
    if (!valid) return null;
  } catch {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as SessionPayload;
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) return null;
    if (!payload.userId || !payload.email) return null;
    return payload;
  } catch {
    return null;
  }
}

export function sessionCookieHeader(token: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_SEC}${secure}`;
}

export function clearSessionCookieHeader(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

export function parseSessionCookie(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  const parts = cookieHeader.split(";").map((p) => p.trim());
  for (const part of parts) {
    if (part.startsWith(`${COOKIE_NAME}=`)) {
      return part.slice(COOKIE_NAME.length + 1);
    }
  }
  return null;
}

export { COOKIE_NAME, MAX_AGE_SEC };

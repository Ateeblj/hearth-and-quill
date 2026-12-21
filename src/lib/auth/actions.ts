"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { connectMongo } from "@/lib/mongodb";
import { UserModel } from "@/lib/models";
import { hashPassword, verifyPassword } from "./password";
import {
  createSessionToken,
  verifySessionToken,
  COOKIE_NAME,
  MAX_AGE_SEC,
  type SessionPayload,
} from "./session";

/** Generate a secure random hex token without node:crypto (Web Crypto). */
function generateResetToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(200),
  password: z.string().min(8).max(128),
  phone: z.string().max(30).optional(),
});

const loginSchema = z.object({
  email: z.string().email().max(200),
  password: z.string().min(1).max(128),
});

function publicUser(u: {
  _id: unknown;
  name: string;
  email: string;
  role: string;
  phone?: string;
  emailVerified?: boolean;
  newsletter?: boolean;
}) {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    role: u.role as "customer" | "admin",
    phone: u.phone || "",
    emailVerified: Boolean(u.emailVerified),
    newsletter: Boolean(u.newsletter),
  };
}

async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  const isProd = process.env.NODE_ENV === "production";
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SEC,
  });
}

async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/** Read current session from cookie (server-only). */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

/** Get current user for client components / layouts. */
export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return { user: null as null };

  try {
    await connectMongo();
    const user = (await UserModel.findById(session.userId).lean()) as {
      _id: unknown;
      name: string;
      email: string;
      role: string;
      phone?: string;
      emailVerified?: boolean;
      newsletter?: boolean;
    } | null;
    if (!user) return { user: null };
    return { user: publicUser(user) };
  } catch {
    return { user: null };
  }
}

export async function registerUser(data: {
  name: string;
  email: string;
  password: string;
  phone?: string;
}) {
  const parsed = registerSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: "Invalid input." };
  }

  try {
    await connectMongo();
  } catch (e) {
    console.error("[registerUser] DB error", e);
    return {
      ok: false as const,
      error: "Cannot reach database. Check MongoDB Atlas Network Access (whitelist your IP).",
    };
  }
  const email = parsed.data.email.toLowerCase().trim();
  const existing = await UserModel.findOne({ email }).lean();
  if (existing) {
    return { ok: false as const, error: "An account with this email already exists." };
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = (await UserModel.create({
    name: parsed.data.name.trim(),
    email,
    passwordHash,
    phone: parsed.data.phone?.trim() || "",
    role: "customer",
  })) as unknown as { _id: unknown; name: string; email: string; role: string; phone?: string };

  const token = await createSessionToken({
    _id: String(user._id),
    email: user.email,
    role: user.role as "customer" | "admin",
    name: user.name,
  });
  await setSessionCookie(token);

  return { ok: true as const, user: publicUser(user) };
}

export async function loginUser(data: { email: string; password: string }) {
  const parsed = loginSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: "Invalid input." };
  }

  try {
    await connectMongo();
  } catch (e) {
    console.error("[loginUser] DB error", e);
    return {
      ok: false as const,
      error: "Cannot reach database. Check MongoDB Atlas Network Access (whitelist your IP).",
    };
  }
  const email = parsed.data.email.toLowerCase().trim();
  const user = (await UserModel.findOne({ email })) as unknown as {
    _id: unknown;
    name: string;
    email: string;
    role: string;
    phone?: string;
    passwordHash: string;
  } | null;
  if (!user) {
    return { ok: false as const, error: "Invalid email or password." };
  }

  const valid = await verifyPassword(parsed.data.password, user.passwordHash);
  if (!valid) {
    return { ok: false as const, error: "Invalid email or password." };
  }

  const token = await createSessionToken({
    _id: String(user._id),
    email: user.email,
    role: user.role as "customer" | "admin",
    name: user.name,
  });
  await setSessionCookie(token);

  return { ok: true as const, user: publicUser(user) };
}

export async function logoutUser() {
  await clearSessionCookie();
  return { ok: true as const };
}

export async function requestPasswordReset(data: { email: string }) {
  const parsed = z.object({ email: z.string().email().max(200) }).safeParse(data);
  if (!parsed.success) {
    return {
      ok: true as const,
      message: "If an account exists for that email, a reset link has been sent.",
    };
  }
  const email = parsed.data.email.toLowerCase().trim();
  await connectMongo();
  const user = await UserModel.findOne({ email });

  if (user) {
    const token = generateResetToken();
    user.resetToken = token;
    user.resetTokenExpires = new Date(Date.now() + 30 * 60 * 1000);
    await user.save();
    if (process.env.NODE_ENV !== "production") {
      console.log(`[auth] Password reset URL for ${email}: /reset-password?token=${token}`);
    }
  }

  return {
    ok: true as const,
    message: "If an account exists for that email, a reset link has been sent.",
  };
}

export async function resetPassword(data: { token: string; password: string }) {
  if (!data.token || data.password.length < 8 || data.password.length > 128) {
    return { ok: false as const, error: "Invalid input." };
  }

  await connectMongo();
  const user = await UserModel.findOne({
    resetToken: data.token,
    resetTokenExpires: { $gt: new Date() },
  });

  if (!user) {
    return { ok: false as const, error: "This reset link is invalid or has expired." };
  }

  user.passwordHash = await hashPassword(data.password);
  user.resetToken = null;
  user.resetTokenExpires = null;
  await user.save();
  await clearSessionCookie();

  return { ok: true as const, message: "Password updated. You can sign in now." };
}

/** Use inside other server actions / server components. */
export async function requireUser(roles?: Array<"customer" | "admin">) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  if (roles && !roles.includes(session.role)) {
    redirect("/");
  }
  return session;
}

export type PublicUser = {
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
  phone: string;
  emailVerified?: boolean;
  newsletter?: boolean;
};

const updateProfileSchema = z.object({
  name: z.string().min(2).max(80),
  phone: z.string().max(30).optional(),
  email: z.string().email().max(200).optional(),
  newsletter: z.boolean().optional(),
});

/** Update the signed-in user's name, phone, newsletter preference, and optionally email. */
export async function updateProfile(data: {
  name: string;
  phone?: string;
  email?: string;
  newsletter?: boolean;
}) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Not signed in." };

  const parsed = updateProfileSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: "Invalid profile data." };
  }

  try {
    await connectMongo();
    const user = await UserModel.findById(session.userId);
    if (!user) return { ok: false as const, error: "User not found." };

    user.name = parsed.data.name.trim();
    if (parsed.data.phone !== undefined) user.phone = parsed.data.phone.trim();
    if (parsed.data.newsletter !== undefined) user.newsletter = parsed.data.newsletter;

    let emailChanged = false;
    if (parsed.data.email) {
      const nextEmail = parsed.data.email.toLowerCase().trim();
      if (nextEmail !== user.email) {
        const clash = await UserModel.findOne({ email: nextEmail }).lean();
        if (clash) return { ok: false as const, error: "That email is already in use." };
        user.email = nextEmail;
        user.emailVerified = false;
        emailChanged = true;
      }
    }

    await user.save();

    // Refresh session cookie so name/email stay in sync
    const token = await createSessionToken({
      _id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role as "customer" | "admin",
    });
    await setSessionCookie(token);

    return {
      ok: true as const,
      user: publicUser(user),
      emailChanged,
      message: emailChanged
        ? "Profile saved. Please verify your new email."
        : "Profile saved.",
    };
  } catch (e) {
    console.error("updateProfile", e);
    return { ok: false as const, error: "Could not save profile." };
  }
}

const changePasswordSchema = z.object({
  current: z.string().min(1).max(128),
  next: z.string().min(8).max(128),
});

/** Change password for the signed-in user after verifying the current one. */
export async function changePassword(data: { current: string; next: string }) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Not signed in." };

  const parsed = changePasswordSchema.safeParse(data);
  if (!parsed.success) {
    return { ok: false as const, error: "Password must be at least 8 characters." };
  }

  try {
    await connectMongo();
    const user = await UserModel.findById(session.userId);
    if (!user) return { ok: false as const, error: "User not found." };

    const ok = await verifyPassword(parsed.data.current, user.passwordHash);
    if (!ok) return { ok: false as const, error: "Current password is incorrect." };

    user.passwordHash = await hashPassword(parsed.data.next);
    await user.save();

    return { ok: true as const, message: "Password updated." };
  } catch (e) {
    console.error("changePassword", e);
    return { ok: false as const, error: "Could not update password." };
  }
}

const addressInputSchema = z.object({
  label: z.string().trim().min(1).max(40).default("Home"),
  fullName: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(5).max(30),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().max(80).optional().default(""),
  postalCode: z.string().trim().max(20).optional().default(""),
  isDefault: z.boolean().optional().default(false),
});

export async function getMyAddresses() {
  const session = await getSession();
  if (!session) return { ok: false as const, addresses: [] };
  try {
    await connectMongo();
    const user = await UserModel.findById(session.userId).select("addresses").lean();
    if (!user) return { ok: false as const, addresses: [] };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const addresses = (user.addresses ?? []).map((a: any) => ({
      id: String(a._id),
      label: String(a.label || "Home"),
      fullName: String(a.fullName || ""),
      phone: String(a.phone || ""),
      line1: String(a.line1 || ""),
      line2: String(a.line2 || ""),
      city: String(a.city || ""),
      state: String(a.state || ""),
      postalCode: String(a.postalCode || ""),
      isDefault: Boolean(a.isDefault),
    }));
    return { ok: true as const, addresses };
  } catch {
    return { ok: false as const, addresses: [] };
  }
}

export async function addMyAddress(input: z.infer<typeof addressInputSchema>) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Not signed in." };
  const parsed = addressInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Please fill all required address fields." };

  await connectMongo();
  const user = await UserModel.findById(session.userId);
  if (!user) return { ok: false as const, error: "User not found." };

  const makeDefault = parsed.data.isDefault || user.addresses.length === 0;
  if (makeDefault) {
    user.addresses.forEach((a) => {
      a.isDefault = false;
    });
  }
  user.addresses.push({ ...parsed.data, country: "Pakistan", isDefault: makeDefault });
  await user.save();
  return getMyAddresses();
}

export async function setDefaultMyAddress(addressId: string) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Not signed in." };
  await connectMongo();
  const user = await UserModel.findById(session.userId);
  if (!user) return { ok: false as const, error: "User not found." };
  user.addresses.forEach((a) => {
    a.isDefault = String(a._id) === addressId;
  });
  await user.save();
  return getMyAddresses();
}

export async function deleteMyAddress(addressId: string) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "Not signed in." };
  await connectMongo();
  const user = await UserModel.findById(session.userId);
  if (!user) return { ok: false as const, error: "User not found." };
  user.addresses.pull({ _id: addressId });
  if (user.addresses.length > 0 && !user.addresses.some((a) => a.isDefault)) {
    user.addresses[0]!.isDefault = true;
  }
  await user.save();
  return getMyAddresses();
}

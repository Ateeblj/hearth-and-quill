import { cookies, headers } from "next/headers";

/**
 * Request helpers used by server actions.
 * Only import this from "use server" modules or Server Components.
 */
export async function getRequestHeader(name: string): Promise<string | undefined> {
  try {
    const h = await headers();
    return h.get(name) ?? undefined;
  } catch {
    return undefined;
  }
}

export async function getRequestCookie(name: string): Promise<string | undefined> {
  try {
    const c = await cookies();
    return c.get(name)?.value;
  } catch {
    return undefined;
  }
}


/**
 * Minimal compatibility layer so phase5 createServerFn / useServerFn call sites
 * work under Next.js App Router without @tanstack/react-start.
 *
 * createServerFn({ method }).inputValidator(fn).handler(fn) → callable async function
 * useServerFn(fn) → fn (server actions are already callable from the client)
 */

type AnyFn = (...args: any[]) => any;

export function createServerFn(_opts?: { method?: string }) {
  let validator: ((d: unknown) => unknown) | null = null;

  const api = {
    inputValidator(fn: (d: unknown) => unknown) {
      validator = fn;
      return api;
    },
    handler<T extends AnyFn>(fn: T): T {
      const wrapped = (async (payload?: { data?: unknown } | unknown) => {
        // Support both { data } (TanStack style) and plain args
        let data = payload;
        if (payload && typeof payload === "object" && "data" in (payload as object)) {
          data = (payload as { data: unknown }).data;
        }
        if (validator) {
          data = validator(data);
        }
        return fn({ data });
      }) as T;
      return wrapped;
    },
  };
  return api;
}

/** Server actions / plain async functions are already invokable from client components. */
export function useServerFn<T extends AnyFn>(fn: T): T {
  return fn;
}

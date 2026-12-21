"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Heart, LayoutDashboard, LogOut, MapPin, Package, Shield, User } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/auth/AuthProvider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/account", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/account/orders", label: "Orders", icon: Package, exact: false },
  { to: "/wishlist", label: "Wishlist", icon: Heart, exact: true },
  { to: "/account/addresses", label: "Addresses", icon: MapPin, exact: true },
  { to: "/account/profile", label: "Profile", icon: User, exact: true },
  { to: "/account/security", label: "Security", icon: Shield, exact: true },
] as const;

export function AccountLayout({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, isLoading, isAuthenticated, logout } = useAuth();

  useEffect(() => {
    if (!isLoading && (!isAuthenticated || !user)) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, user, router]);

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="container-page flex min-h-[50vh] items-center justify-center py-12">
        <p className="text-sm text-muted-foreground">Loading your account…</p>
      </div>
    );
  }

  const isActive = (to: string, exact: boolean) =>
    exact ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);

  async function signOut() {
    await logout();
    toast.success("Signed out");
    router.push("/login");
  }

  return (
    <div className="container-page py-8 sm:py-12">
      <div
        className="mb-6 flex gap-2 overflow-x-auto pb-2 lg:hidden"
        role="navigation"
        aria-label="Account sections"
      >
        {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => {
          const active = isActive(to, exact);
          return (
            <Link
              key={to}
              href={to}
              className={cn(
                "inline-flex h-11 shrink-0 items-center gap-2 rounded-md border border-border bg-paper px-3.5 text-sm text-foreground",
                active && "border-primary bg-primary text-primary-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <div className="rounded-lg border border-border bg-card p-5">
            <p className="eyebrow">Reader account</p>
            <p className="mt-1 font-display text-2xl text-foreground">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>

            <nav aria-label="Account navigation" className="mt-6 flex flex-col gap-1">
              {NAV_ITEMS.map(({ to, label, icon: Icon, exact }) => {
                const active = isActive(to, exact);
                return (
                  <Link
                    key={to}
                    href={to}
                    className={cn(
                      "flex h-11 items-center gap-2.5 rounded-md px-3 text-sm text-foreground transition hover:bg-secondary",
                      active && "bg-primary text-primary-foreground hover:bg-primary/90",
                    )}
                  >
                    <Icon className="size-4" />
                    {label}
                  </Link>
                );
              })}
              <button
                type="button"
                onClick={signOut}
                className="mt-3 flex h-11 items-center gap-2.5 rounded-md border-t border-border px-3 pt-2 text-sm text-muted-foreground transition hover:bg-secondary hover:text-foreground"
              >
                <LogOut className="size-4" />
                Sign out
              </button>
            </nav>
          </div>
        </aside>

        <section className="min-w-0">
          <header className="mb-6 border-b border-border pb-4">
            <h1 className="font-display text-3xl font-medium text-foreground sm:text-4xl">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
          </header>
          {children}
        </section>
      </div>
    </div>
  );
}

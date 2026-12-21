import type { ReactNode } from "react";
import Link from "next/link";
import { BookCover } from "@/components/shared/BookCover";

export function AuthSplitLayout({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="container-page py-10 sm:py-16">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-lg border border-border bg-card shadow-paper lg:grid-cols-2">
        <div className="p-6 sm:p-10">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="mt-2 font-display text-3xl font-medium text-foreground sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>

        <aside className="hidden flex-col justify-between border-l border-border bg-paper-deep/60 p-10 lg:flex">
          <div>
            <p className="eyebrow">Hearth &amp; Quill Reader Account</p>
            <p className="mt-3 font-display text-3xl leading-snug text-foreground">
              &ldquo;A room without books is like a body without a soul.&rdquo;
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Keep your reading list, saved addresses, and order history together across every device.
            </p>
          </div>

          <div className="relative mx-auto my-8 flex h-48 w-64 items-end justify-center" aria-hidden>
            <div className="absolute bottom-0 w-28 -translate-x-14 -rotate-6">
              <BookCover book={{ title: "The Salt Orchard", author: "Mira Calloway", tone: 2 }} size="xs" className="p-3" />
            </div>
            <div className="relative z-10 w-28 -translate-y-2">
              <BookCover book={{ title: "An Atlas of Small Rooms", author: "Theo Lindqvist", tone: 1 }} size="xs" className="p-3" />
            </div>
            <div className="absolute bottom-0 w-28 translate-x-14 rotate-6">
              <BookCover book={{ title: "Lanterns at Low Tide", author: "Ines Okafor", tone: 3 }} size="xs" className="p-3" />
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-border pt-4 text-xs text-muted-foreground">
            <span>Guest cart merges automatically</span>
            <Link href="/categories" className="font-medium text-primary hover:underline">
              Continue as guest
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { POLICIES, type PolicySlug } from "@/lib/support-admin-data";
import { Navbar } from "@/components/home/Navbar";
import { Footer } from "@/components/home/Sections";

const POLICY_LIST = Object.values(POLICIES);

export default function PolicyPage() {
  const params = useParams<{ slug: string }>();
  const slug = params.slug;
  const doc = POLICIES[slug as PolicySlug];
  const [tocOpen, setTocOpen] = useState(false);

  if (!doc) {
    return (
      <>
        <Navbar />
        <div className="container-page max-w-3xl py-16 text-center">
        <p className="eyebrow">Policy not found</p>
        <h1 className="mt-2 font-display text-4xl text-foreground">We couldn&apos;t find that policy</h1>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {POLICY_LIST.map((p) => (
            <Link key={p.slug} href={`/policies/${p.slug}`} className="inline-flex h-10 items-center rounded-md border border-border bg-paper px-4 text-sm hover:border-primary">
              {p.title}
            </Link>
          ))}
        </div>
      </div>
      <Footer />
      </>
    );
  }

  return (
    <>
    <Navbar />
    <div className="container-page py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link href="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="size-3.5" aria-hidden />
        <span>Policies</span>
        <ChevronRight className="size-3.5" aria-hidden />
        <span className="text-foreground">{doc.shortTitle}</span>
      </nav>

      <nav aria-label="Policy switcher" className="mb-8 flex flex-wrap gap-2 border-b border-border pb-4">
        {POLICY_LIST.map((p) => (
          <Link
            key={p.slug}
            href={`/policies/${p.slug}`}
            className={`inline-flex h-10 items-center rounded-md border px-3.5 text-sm ${
              p.slug === doc.slug
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-paper text-foreground hover:bg-secondary"
            }`}
          >
            {p.shortTitle}
          </Link>
        ))}
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24">
            <p className="eyebrow">On this page</p>
            <ul className="mt-3 space-y-2 border-l border-border pl-3 text-sm">
              {doc.sections.map((s) => (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="text-muted-foreground hover:text-primary">
                    {s.heading}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <article className="max-w-[70ch]">
          <header className="border-b border-border pb-6">
            <h1 className="font-display text-4xl font-medium text-foreground sm:text-5xl">{doc.title}</h1>
            <p className="mt-2 text-xs uppercase tracking-wider text-muted-foreground">
              Last updated: {doc.updatedAt}
            </p>
            <p className="mt-4 rounded-md border border-primary/30 bg-paper px-4 py-3 text-xs text-muted-foreground">
              <strong className="text-foreground">Placeholder copy:</strong> Review this wording with a qualified legal advisor before publishing your live store.
            </p>
          </header>

          <div className="mt-5 lg:hidden">
            <button
              type="button"
              onClick={() => setTocOpen((v) => !v)}
              aria-expanded={tocOpen}
              className="flex h-11 w-full items-center justify-between rounded-md border border-border bg-paper px-4 text-sm font-medium"
            >
              On this page
              <ChevronDown className={`size-4 transition-transform ${tocOpen ? "rotate-180" : ""}`} />
            </button>
            {tocOpen && (
              <ul className="mt-2 space-y-2 rounded-md border border-border bg-card p-4 text-sm">
                {doc.sections.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} onClick={() => setTocOpen(false)} className="text-muted-foreground hover:text-primary">
                      {s.heading}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-8 space-y-8 leading-7 text-foreground/90">
            {doc.sections.map((s) => (
              <section key={s.id} id={s.id} className="scroll-mt-24">
                <h2 className="font-display text-2xl font-medium text-foreground">{s.heading}</h2>
                {s.paragraphs.map((p, i) => (
                  <p key={i} className="mt-2 text-base text-muted-foreground">{p}</p>
                ))}
              </section>
            ))}
          </div>

          <footer className="mt-12 flex flex-col items-start justify-between gap-4 rounded-lg border border-border bg-paper p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-2xl text-foreground">Questions about this policy?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Write to our booksellers and we&apos;ll clarify anything before you order.</p>
            </div>
            <Link href="/contact" className="inline-flex h-10 shrink-0 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground">
              Contact us
            </Link>
          </footer>
        </article>
      </div>
    </div>
    <Footer />
    </>
  );
}
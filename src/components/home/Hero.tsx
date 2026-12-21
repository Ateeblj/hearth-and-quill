"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookCover } from "./BookCover";
import { books } from "./data";
import { prefersReducedMotion } from "./motion";

const Shelf3D = lazy(() => import("./Shelf3D"));

/** A row of real covers standing on a shelf (falls back to coloured covers if images are missing). */
function StaticShelf() {
  const row = books.filter((b) => b.coverImage).concat(books.filter((b) => !b.coverImage)).slice(0, 7);
  return (
    <div className="absolute inset-0 flex items-end justify-center pb-10" aria-hidden>
      <div className="relative w-full max-w-xl">
        <div className="flex items-end justify-center gap-2 px-6">
          {row.map((b, i) => (
            <div key={b._id} className="w-[13%] transition-transform duration-300 hover:-translate-y-2" style={{ transform: `rotate(${i === 5 ? -6 : 0}deg) translateY(${i % 3 === 0 ? 0 : 6}px)` }}>
              <BookCover book={b} size="sm" priority className="[&>span:nth-child(n+3)]:hidden" />
            </div>
          ))}
        </div>
        <div className="h-3 rounded-sm bg-cover-6 shadow-paper" />
      </div>
    </div>
  );
}

function MagneticButton({ children, href }: { children: React.ReactNode; href: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
  };
  return (
    <Button asChild size="lg" className="h-12 px-7 transition-transform duration-200">
      <a ref={ref} href={href} onPointerMove={move} onPointerLeave={() => ref.current && (ref.current.style.transform = "")}>
        {children}
      </a>
    </Button>
  );
}

export function Hero() {
  const [use3D, setUse3D] = useState(false);
  const [ready, setReady] = useState(false);
  const headline = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const capable = window.matchMedia("(min-width: 1024px) and (pointer: fine)").matches && !prefersReducedMotion() && (nav.deviceMemory ?? 8) >= 4;
    const hasRealCovers = books.some((b) => b.coverImage);
    if (capable && !hasRealCovers) {
      const id = window.setTimeout(() => setUse3D(true), 300);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, []);

  useEffect(() => {
    const h = headline.current;
    if (!h || prefersReducedMotion()) return;
    let revert: (() => void) | undefined;
    (async () => {
      const { gsap } = await import("gsap");
      const { SplitText } = await import("gsap/SplitText");
      gsap.registerPlugin(SplitText);
      const split = SplitText.create(h, { type: "words,lines", mask: "lines" });
      const tl = gsap.from(split.lines, { yPercent: 105, duration: 1, ease: "power4.out", stagger: 0.08 });
      gsap.from("[data-hero-fade]", { opacity: 0, y: 16, duration: 0.8, delay: 0.4, stagger: 0.08 });
      revert = () => { tl.kill(); split.revert(); };
    })();
    return () => revert?.();
  }, []);

  return (
    <section aria-labelledby="hero-title" className="paper-grain relative overflow-hidden border-b">
      <div className="container-page grid min-h-[calc(100svh-7rem)] items-center gap-10 py-12 lg:grid-cols-[1fr_1.1fr] lg:py-0">
        <div className="relative z-10 max-w-xl">
          <p className="eyebrow mb-6" data-hero-fade>An independent bookshop · Est. 1987</p>
          <h1 id="hero-title" ref={headline} className="text-5xl font-medium leading-[0.98] sm:text-6xl lg:text-7xl xl:text-8xl">
            Stories worth <em className="text-primary">pulling</em> from the shelf.
          </h1>
          <p className="mt-6 max-w-md text-lg text-muted-foreground" data-hero-fade>
            Hand-picked fiction, essays and rare finds, chosen by people who read every one of them.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3" data-hero-fade>
            <MagneticButton href="/shop">Browse the shelf <ArrowRight className="size-4" /></MagneticButton>
            <Button asChild variant="outline" size="lg" className="h-12 border-foreground/30 bg-transparent px-7">
              <a href="#new-arrivals">New arrivals</a>
            </Button>
          </div>
        </div>
        <div className="relative h-[240px] sm:h-[380px] lg:h-[620px]">
          <div className={ready ? "opacity-0 transition-opacity duration-700" : "transition-opacity duration-700"}><StaticShelf /></div>
          {use3D && (
            <Suspense fallback={null}>
              <div className={ready ? "absolute inset-0 opacity-100 transition-opacity duration-700" : "absolute inset-0 opacity-0"}>
                <Shelf3D onReady={() => setReady(true)} />
              </div>
            </Suspense>
          )}
          {use3D && ready && <p className="eyebrow absolute bottom-2 right-0">Hover a spine · move to look around</p>}
        </div>
      </div>
    </section>
  );
}

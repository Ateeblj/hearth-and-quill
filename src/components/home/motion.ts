import { useEffect, type RefObject } from "react";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Splits [data-split] headlines and fades in [data-reveal] children on scroll. */
export function useReveal(scope: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = scope.current;
    if (!el || prefersReducedMotion()) return;
    let ctx: { revert: () => void } | undefined;
    let cancelled = false;
    (async () => {
      const { gsap } = await import("gsap");
      const { ScrollTrigger } = await import("gsap/ScrollTrigger");
      const { SplitText } = await import("gsap/SplitText");
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger, SplitText);
      ctx = gsap.context(() => {
        el.querySelectorAll<HTMLElement>("[data-split]").forEach((h) => {
          const split = SplitText.create(h, { type: "words", mask: "words" });
          gsap.from(split.words, {
            yPercent: 110, duration: 0.8, ease: "power3.out", stagger: 0.06,
            scrollTrigger: { trigger: h, start: "top 85%", once: true },
          });
        });
        const items = el.querySelectorAll<HTMLElement>("[data-reveal]");
        if (items.length)
          gsap.from(items, {
            y: 28, opacity: 0, duration: 0.7, ease: "power2.out", stagger: 0.07,
            scrollTrigger: { trigger: el, start: "top 80%", once: true },
          });
      }, el);
    })();
    return () => { cancelled = true; ctx?.revert(); };
  }, [scope]);
}

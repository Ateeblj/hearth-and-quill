"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { listApprovedReviews, submitBookReview } from "@/lib/storefront.functions";

export function ReviewForm({ slug, title }: { slug: string; title: string }) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      id="write-review"
      className="container-page max-w-2xl space-y-3 py-8"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const res = await submitBookReview({ bookSlug: slug, bookTitle: title, rating, text });
          if (res.ok) { toast.success(res.message); setText(""); } else toast.error(res.error);
        } catch {
          toast.error("Could not submit review.");
        }
        setBusy(false);
      }}
    >
      <h2 className="font-display text-3xl">Write a review</h2>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" aria-label={`${n} stars`} onClick={() => setRating(n)} className="text-2xl text-primary">{n <= rating ? "★" : "☆"}</button>
        ))}
      </div>
      <textarea required minLength={5} rows={4} value={text} onChange={(e) => setText(e.target.value)} className="w-full rounded-md border border-input bg-paper p-3" placeholder="What did you think?" />
      <button disabled={busy} className="rounded-md bg-primary px-4 py-2 text-primary-foreground">{busy ? "Sending…" : "Submit review"}</button>
    </form>
  );
}

export function RecentReviews({ all = false }: { all?: boolean }) {
  const [list, setList] = useState<Awaited<ReturnType<typeof listApprovedReviews>> | null>(null);
  useEffect(() => {
    listApprovedReviews(all ? 100 : 3).then(setList).catch(() => setList([]));
  }, [all]);
  return (
    <section className="container-page py-12">
      <div className="flex items-end justify-between">
        <h2 className="font-display text-3xl">Reader reviews</h2>
        {!all && <Link href="/reviews" className="underline">See all</Link>}
      </div>
      {list?.length === 0 && <p className="mt-4 text-muted-foreground">No reviews yet.</p>}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {list?.map((r) => (
          <article key={r.id} className="rounded-md border bg-card p-5">
            <p className="text-primary">{"★".repeat(r.rating)}</p>
            <p className="mt-2">{r.text}</p>
            <p className="mt-3 text-sm text-muted-foreground">{r.author} · {r.book}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

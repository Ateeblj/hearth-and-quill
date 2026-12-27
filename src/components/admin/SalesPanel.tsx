"use client";

import { useEffect, useState } from "react";
import { adminSalesSummary } from "@/lib/admin/admin.functions";
import { formatPrice } from "@/lib/bookstore-data";

type Data = Awaited<ReturnType<typeof adminSalesSummary>>;

export function SalesPanel({ show }: { show: "sales" | "low" }) {
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    adminSalesSummary().then(setData).catch(() => setFailed(true));
  }, []);
  if (failed) return <p className="mt-3 text-sm text-destructive">Could not load data from the database.</p>;
  if (!data) return <p className="mt-3 text-sm text-muted-foreground">Loading…</p>;
  if (show === "low")
    return data.low.length === 0 ? (
      <p className="mt-3 text-sm text-muted-foreground">No low stock books.</p>
    ) : (
      <ul className="mt-3 divide-y divide-border text-sm">
        {data.low.map((b) => (
          <li key={b.title} className="flex justify-between py-2.5"><span>{b.title}</span><span className="text-primary">{b.stock} left</span></li>
        ))}
      </ul>
    );
  const max = Math.max(1, ...data.periods.map((p) => p.total));
  return (
    <div className="rounded-lg border border-border bg-card p-5">
      <h1 className="font-display text-2xl">Sales overview</h1>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {data.periods.map((p) => (
          <div key={p.label}>
            <p className="eyebrow">{p.label}</p>
            <p className="font-display text-2xl">{formatPrice(p.total)}</p>
            <p className="text-xs text-muted-foreground">{p.count} orders</p>
            <div className="mt-2 h-2 rounded bg-secondary"><div className="h-2 rounded bg-primary" style={{ width: `${(p.total / max) * 100}%` }} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}

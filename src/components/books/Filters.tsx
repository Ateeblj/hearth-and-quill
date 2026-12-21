"use client";

import { useEffect, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";
import { Input } from "@/components/ui/input";
import { categories } from "@/components/home/data";
import { LANGUAGES, PRICE_MAX, PRICE_MIN, type ShopFilters } from "./catalog";

type Patch = (p: Partial<ShopFilters>) => void;

function CheckGroup({ legend, name, options, selected, onChange }: {
  legend: string; name: string; options: { value: string; label: string; count?: number }[]; selected: string[]; onChange: (v: string[]) => void;
}) {
  return (
    <fieldset className="border-b py-5">
      <legend className="eyebrow mb-3">{legend}</legend>
      <ul className="space-y-1">
        {options.map((o) => {
          const id = `${name}-${o.value}`;
          const checked = selected.includes(o.value);
          return (
            <li key={o.value} className="flex min-h-9 items-center gap-3">
              <Checkbox id={id} checked={checked} onCheckedChange={(c) => onChange(c ? [...selected, o.value] : selected.filter((x) => x !== o.value))} />
              <label htmlFor={id} className="flex flex-1 cursor-pointer justify-between text-sm">
                <span>{o.label}</span>{o.count !== undefined && <span className="text-muted-foreground">{o.count}</span>}
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

export function FilterPanel({ f, patch, counts, onClear }: { f: ShopFilters; patch: Patch; counts: Map<string, number>; onClear: () => void }) {
  const [range, setRange] = useState<[number, number]>([f.min, f.max]);
  useEffect(() => setRange([f.min, f.max]), [f.min, f.max]);
  const commit = (r: [number, number]) => patch({ min: Math.min(r[0], r[1]), max: Math.max(r[0], r[1]), page: 1 });

  return (
    <form aria-label="Filter books" onSubmit={(e) => e.preventDefault()}>
      <div className="flex items-center justify-between pb-2">
        <h2 className="font-display text-2xl">Filters</h2>
        <button type="button" onClick={onClear} className="min-h-11 text-sm underline underline-offset-4">Clear all</button>
      </div>
      <CheckGroup legend="Category" name="cat" selected={f.cat} onChange={(cat) => patch({ cat, page: 1 })}
        options={categories.map((c) => ({ value: c.slug, label: c.name, count: counts.get(c.slug) ?? 0 }))} />
      <fieldset className="border-b py-5">
        <legend className="eyebrow mb-4">Price</legend>
        <Slider min={PRICE_MIN} max={PRICE_MAX} step={50} value={range} onValueChange={(v) => setRange([v[0] ?? PRICE_MIN, v[1] ?? PRICE_MAX])} onValueCommit={(v) => commit([v[0] ?? PRICE_MIN, v[1] ?? PRICE_MAX])} aria-label="Price range" />
        <div className="mt-4 flex items-center gap-2">
          <label className="sr-only" htmlFor="pmin">Minimum price</label>
          <Input id="pmin" type="number" inputMode="numeric" min={PRICE_MIN} max={PRICE_MAX} value={range[0]} className="h-11 bg-paper"
            onChange={(e) => setRange([Number(e.target.value), range[1]])} onBlur={() => commit(range)} />
          <span aria-hidden>–</span>
          <label className="sr-only" htmlFor="pmax">Maximum price</label>
          <Input id="pmax" type="number" inputMode="numeric" min={PRICE_MIN} max={PRICE_MAX} value={range[1]} className="h-11 bg-paper"
            onChange={(e) => setRange([range[0], Number(e.target.value)])} onBlur={() => commit(range)} />
        </div>
      </fieldset>
      <CheckGroup legend="Language" name="lang" selected={f.lang} onChange={(lang) => patch({ lang, page: 1 })} options={LANGUAGES.map((l) => ({ value: l, label: l }))} />
      <CheckGroup legend="Availability" name="avail" selected={f.avail} onChange={(avail) => patch({ avail, page: 1 })}
        options={[{ value: "in-stock", label: "In stock" }, { value: "pre-order", label: "Pre-order" }, { value: "out-of-stock", label: "Out of stock" }]} />
      <CheckGroup legend="Format" name="format" selected={f.format} onChange={(format) => patch({ format, page: 1 })}
        options={[{ value: "paperback", label: "Paperback" }, { value: "hardcover", label: "Hardcover" }]} />
      <CheckGroup legend="Rating" name="rating" selected={f.rating ? ["4"] : []} onChange={(v) => patch({ rating: v.length ? 4 : 0, page: 1 })}
        options={[{ value: "4", label: "4 stars & up" }]} />
    </form>
  );
}

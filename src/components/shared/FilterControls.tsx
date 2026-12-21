"use client";

import { LANGUAGES, type Availability, type BookFormat } from "@/lib/bookstore-data";
import { Checkbox } from "@/components/ui/checkbox";
import { Slider } from "@/components/ui/slider";

export type FilterState = {
  formats: BookFormat[];
  languages: string[];
  availability: Availability[];
  minRating: number;
  maxPrice: number;
};

export const DEFAULT_FILTERS: FilterState = {
  formats: [],
  languages: [],
  availability: [],
  minRating: 0,
  maxPrice: 5000,
};

function toggleItem<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

export function FilterControls({
  value,
  onChange,
  onReset,
}: {
  value: FilterState;
  onChange: (next: FilterState) => void;
  onReset: () => void;
}) {
  const activeCount =
    value.formats.length +
    value.languages.length +
    value.availability.length +
    (value.minRating > 0 ? 1 : 0) +
    (value.maxPrice < 5000 ? 1 : 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <span className="eyebrow">Filter shelves</span>
        {activeCount > 0 && (
          <button type="button" onClick={onReset} className="text-xs font-medium text-primary hover:underline">
            Clear ({activeCount})
          </button>
        )}
      </div>

      <div>
        <p className="mb-2.5 text-sm font-medium">Format</p>
        <div className="space-y-2">
          {(["paperback", "hardcover"] as const).map((fmt) => (
            <label key={fmt} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm capitalize">
              <Checkbox
                checked={value.formats.includes(fmt)}
                onCheckedChange={() => onChange({ ...value, formats: toggleItem(value.formats, fmt) })}
              />
              {fmt}
            </label>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2.5 text-sm font-medium">Availability</p>
        <div className="space-y-2">
          {(
            [
              ["in-stock", "In stock"],
              ["pre-order", "Pre-order"],
              ["out-of-stock", "Out of stock"],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
              <Checkbox
                checked={value.availability.includes(key)}
                onCheckedChange={() => onChange({ ...value, availability: toggleItem(value.availability, key) })}
              />
              {label}
            </label>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-2.5 flex items-center justify-between text-sm">
          <span className="font-medium">Max price</span>
          <span className="text-muted-foreground">Rs. {value.maxPrice}</span>
        </div>
        <Slider
          min={0}
          max={5000}
          step={50}
          value={[value.maxPrice]}
          onValueChange={(vals) => onChange({ ...value, maxPrice: vals[0] ?? 5000 })}
        />
      </div>

      <div>
        <p className="mb-2.5 text-sm font-medium">Language</p>
        <div className="space-y-2">
          {LANGUAGES.map((lang) => (
            <label key={lang} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm">
              <Checkbox
                checked={value.languages.includes(lang)}
                onCheckedChange={() => onChange({ ...value, languages: toggleItem(value.languages, lang) })}
              />
              {lang}
            </label>
          ))}
        </div>
      </div>

      <div>
        <p className="mb-2.5 text-sm font-medium">Minimum rating</p>
        <div className="flex flex-wrap gap-2">
          {[0, 4, 4.5].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => onChange({ ...value, minRating: r })}
              className={`h-9 rounded-md border px-3 text-xs font-medium transition ${
                value.minRating === r
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-paper text-foreground hover:bg-secondary"
              }`}
            >
              {r === 0 ? "Any" : `${r}+ ★`}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
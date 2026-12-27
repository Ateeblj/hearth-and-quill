"use client";

import { useState } from "react";
import { Search } from "lucide-react";

export function TitleSearch({ titles, onSearch }: { titles: string[]; onSearch: (q: string) => void }) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const matches = text ? titles.filter((t) => t.toLowerCase().startsWith(text.toLowerCase())).slice(0, 8) : [];
  const pick = (value: string) => {
    setText(value);
    setOpen(false);
    onSearch(value);
  };
  return (
    <form className="relative flex max-w-md gap-2" onSubmit={(e) => { e.preventDefault(); pick(text.trim()); }}>
      <input
        value={text}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(at + 1, matches.length - 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(at - 1, 0)); }
          if (e.key === "Enter" && open && matches[at]) { e.preventDefault(); pick(matches[at]); }
        }}
        onChange={(e) => { setAt(-1); setText(e.target.value); setOpen(true); if (!e.target.value) onSearch(""); }}
        placeholder="Search by title"
        aria-label="Search by title"
        className="h-10 w-full rounded-md border border-input bg-paper px-3 text-sm"
      />
      <button type="submit" className="flex items-center gap-1 rounded-md border border-border px-3 text-sm">
        <Search className="size-4" /> Search
      </button>
      {open && matches.length > 0 && (
        <ul className="absolute left-0 top-11 z-20 w-full rounded-md border border-border bg-card shadow-lg">
          {matches.map((t, i) => (
            <li key={t}>
              <button type="button" onClick={() => pick(t)} className={`w-full px-3 py-2 text-left text-sm hover:bg-secondary ${i === at ? "bg-secondary" : ""}`}>{t}</button>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

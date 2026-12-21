"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import type { Book } from "./data";

type CoverBook = Pick<Book, "title" | "author" | "tone"> & { coverImage?: string };

/**
 * Shows the real cover image when there is one. If the image is missing or fails to load
 * (offline, 404, blocked) it quietly falls back to the typographic cover.
 */
export function BookCover({
  book,
  className,
  size = "md",
  priority = false,
}: {
  book: CoverBook;
  className?: string;
  size?: "sm" | "md" | "lg";
  priority?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [book.coverImage]);

  if (book.coverImage && !failed) {
    return (
      <div
        role="img"
        aria-label={`Cover of ${book.title} by ${book.author}`}
        className={cn("relative block aspect-[2/3] overflow-hidden rounded-sm bg-paper-deep shadow-book", className)}
      >
        {/* Plain <img>: Open Library redirects to archive.org, which next/image's optimizer handles badly. */}
        <img
          src={book.coverImage}
          alt=""
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* soft spine shading so flat scans feel like books */}
        <span aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/25 to-transparent" />
      </div>
    );
  }

  // Typographic placeholder when no real cover exists
  return (
    <div
      role="img"
      aria-label={`Cover of ${book.title} by ${book.author}`}
      className={cn(
        `bg-cover-${book.tone}`,
        "relative flex aspect-[2/3] flex-col justify-between overflow-hidden rounded-sm text-cover-ink shadow-book",
        size === "sm" ? "p-3" : size === "lg" ? "p-8" : "p-5",
        className,
      )}
    >
      <span className="absolute inset-y-0 left-0 w-2 bg-ink/20" aria-hidden />
      <span className="absolute inset-3 rounded-[2px] border border-cover-ink/25" aria-hidden />
      <span className={cn("relative eyebrow text-cover-ink/80", size === "sm" && "text-[0.55rem]")}>Hearth &amp; Quill</span>
      <span className={cn("relative font-display leading-[1.05]", size === "sm" ? "text-base" : size === "lg" ? "text-4xl md:text-5xl" : "text-2xl")}>
        {book.title}
      </span>
      <span className={cn("relative font-sans text-cover-ink/85", size === "sm" ? "text-[0.65rem]" : "text-sm")}>{book.author}</span>
    </div>
  );
}

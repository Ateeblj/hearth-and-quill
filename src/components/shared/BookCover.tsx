import { cn } from "@/lib/utils";
import type { BookItem } from "@/lib/bookstore-data";
import { BookCover as ImageCover } from "@/components/home/BookCover";

export function BookCover({
  book,
  className,
  size = "md",
}: {
  book: Pick<BookItem, "title" | "author" | "tone"> & { coverImage?: string };
  className?: string;
  size?: "xs" | "sm" | "md" | "lg";
}) {
  if (book.coverImage) {
    return <ImageCover book={book} size={size === "xs" ? "sm" : size} className={className} />;
  }
  return (
    <div
      role="img"
      aria-label={`Cover of ${book.title} by ${book.author}`}
      className={cn(
        `bg-cover-${book.tone}`,
        "relative flex aspect-[2/3] flex-col justify-between overflow-hidden rounded-sm text-cover-ink shadow-book select-none",
        size === "xs"
          ? "p-1.5"
          : size === "sm"
            ? "p-3"
            : size === "lg"
              ? "p-7"
              : "p-4",
        className,
      )}
    >
      <span className="absolute inset-y-0 left-0 w-1.5 bg-ink/20" aria-hidden />
      {size !== "xs" && (
        <span className="absolute inset-2.5 rounded-[2px] border border-cover-ink/25" aria-hidden />
      )}
      {size !== "xs" && (
        <span className={cn("relative eyebrow text-cover-ink/80", size === "sm" && "text-[0.52rem]")}>
          Hearth &amp; Quill
        </span>
      )}
      <span
        className={cn(
          "relative font-display leading-[1.06] line-clamp-3",
          size === "xs"
            ? "text-[0.55rem]"
            : size === "sm"
              ? "text-base"
              : size === "lg"
                ? "text-3xl"
                : "text-xl",
        )}
      >
        {book.title}
      </span>
      {size !== "xs" && (
        <span className={cn("relative truncate font-sans text-cover-ink/85", size === "sm" ? "text-[0.65rem]" : "text-xs")}>
          {book.author}
        </span>
      )}
    </div>
  );
}
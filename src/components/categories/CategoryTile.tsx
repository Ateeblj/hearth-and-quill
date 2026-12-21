import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { getBooks, type CategoryModel } from "@/lib/bookstore-data";
import { BookCover } from "@/components/shared/BookCover";

export function CategoryTile({ category }: { category: CategoryModel }) {
  const sampleBooks = getBooks()
    .filter((b) => b.category === category.slug)
    .slice(0, category.featured ? 4 : 3);

  const showCollage = category.hasCollage !== false && sampleBooks.length > 0;

  return (
    <Link
      href={`/categories/${category.slug}`}
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden rounded-lg border border-border bg-card p-6 transition-shadow duration-300 hover:shadow-paper",
        category.featured ? "md:col-span-2 md:flex-row md:items-center md:gap-8 md:p-8" : "gap-6",
      )}
    >
      <div className={cn("flex flex-col", category.featured ? "md:max-w-sm" : "")}>
        <span className="eyebrow">
          {category.count.toLocaleString()} {category.count === 1 ? "book" : "books"}
        </span>
        <h2 className={cn("mt-2 font-display leading-tight text-foreground", category.featured ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl")}>
          {category.name}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{category.tagline}</p>
        <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
          Explore shelf
          <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
        </span>
      </div>

      {showCollage ? (
        <div
          aria-hidden
          className={cn(
            "relative flex items-end justify-center pt-4",
            category.featured ? "h-48 w-full md:h-52 md:w-72 md:shrink-0" : "h-40 w-full",
          )}
        >
          {sampleBooks.map((book, idx) => {
            const total = sampleBooks.length;
            const mid = (total - 1) / 2;
            const offset = idx - mid;
            return (
              <div
                key={book._id}
                style={{
                  zIndex: idx + 1,
                  transform: `translateX(${offset * 22}px) rotate(${offset * 4}deg)`,
                }}
                className={cn(
                  "absolute bottom-0 w-24 transition-transform duration-300 ease-out sm:w-26",
                  offset < 0 && "group-hover:-translate-x-3 group-hover:-rotate-6",
                  offset > 0 && "group-hover:translate-x-3 group-hover:rotate-6",
                  offset === 0 && "group-hover:-translate-y-2",
                )}
              >
                <BookCover book={book} size="xs" className="p-2.5 [&>span:nth-child(3)]:text-[0.65rem]" />
              </div>
            );
          })}
        </div>
      ) : (
        <div className="flex h-36 flex-col items-center justify-center rounded-md border border-dashed border-border bg-paper-deep/50 px-4 text-center">
          <span className="font-display text-2xl italic text-foreground/80">{category.name}</span>
          <span className="mt-1 text-xs text-muted-foreground">Typographic shelf preview</span>
        </div>
      )}
    </Link>
  );
}
import Link from "next/link";
import type { ChoirCategorySummary } from "@/types/library";

export function HomeCategories({ categories }: { categories: ChoirCategorySummary[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {categories.map((category) => (
        <li key={category.slug}>
          <Link
            href={`/choir/${category.slug}`}
            className="flex h-full flex-col rounded-2xl border border-line bg-card p-5 shadow-sm hover:border-pine"
          >
            <h3 className="font-display text-2xl font-semibold tracking-tight">{category.name}</h3>
            <p className="mt-2 flex-1 text-sm leading-6 text-muted">{category.description}</p>
            <p className="mt-5 text-sm font-semibold">
              {category.songCount} {category.songCount === 1 ? "song" : "songs"}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

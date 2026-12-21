import { Search } from "lucide-react";

export const fieldClassName =
  "h-12 w-full rounded-xl border border-line bg-card px-4 text-base text-ink outline-none ring-pine placeholder:text-muted/70 focus:ring-2";

export function SongSearch() {
  return (
    <form action="/search" method="get" role="search" className="flex flex-col gap-3 sm:flex-row">
      <label htmlFor="library-search" className="sr-only">
        Search the song library
      </label>
      <input
        id="library-search"
        name="q"
        type="search"
        placeholder="Search by title, composer, or arranger"
        className={fieldClassName}
      />
      <button
        type="submit"
        className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-pine px-5 font-semibold text-white hover:bg-pine-deep"
      >
        <Search className="size-4" aria-hidden="true" />
        Search
      </button>
    </form>
  );
}

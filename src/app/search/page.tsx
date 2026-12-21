import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/Container";
import { SongLibrary } from "@/components/SongLibrary";
import { categoryNameMap, searchSongs } from "@/lib/library";
import { readQueryParam } from "@/lib/read-query";

export const metadata: Metadata = {
  title: "Song library",
  description: "Search the Choir Studio library by title, composer, or arranger.",
};

export default function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<SearchFallback />}>
      <SearchResults searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchResults({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const query = readQueryParam((await searchParams).q).trim();
  const songs = await searchSongs(query);

  return (
    <Container className="py-8 sm:py-10">
      <h1 className="font-display text-4xl font-semibold tracking-tight">
        {query ? `Results for “${query}”` : "Song library"}
      </h1>
      <p className="mt-3 max-w-2xl text-lg leading-8 text-muted">
        {query
          ? "Matches include the title, composer, and arranger."
          : "Browse the shared library. You do not need an account to look at songs."}
      </p>
      <div className="mt-8">
        <SongLibrary songs={songs} categoryNames={categoryNameMap()} showCategory />
      </div>
    </Container>
  );
}

function SearchFallback() {
  return (
    <Container className="py-8 sm:py-10">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Song library</h1>
      <p className="mt-4 text-muted">Loading songs…</p>
    </Container>
  );
}

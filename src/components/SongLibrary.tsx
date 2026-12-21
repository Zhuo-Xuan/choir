"use client";

import { useMemo, useState } from "react";
import { fieldClassName } from "@/components/SongSearch";
import { SongCard } from "@/components/SongCard";
import type { Song } from "@/types/library";

export function SongLibrary({
  songs,
  categoryNames,
  showCategory = false,
}: {
  songs: Song[];
  categoryNames: Record<string, string>;
  showCategory?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [part, setPart] = useState("all");
  const [sort, setSort] = useState<"title" | "composer">("title");

  const partNames = useMemo(() => {
    const names = new Set<string>();
    for (const song of songs) {
      for (const vocalPart of song.vocalParts) {
        names.add(vocalPart.name);
      }
    }
    return [...names].sort((left, right) => left.localeCompare(right));
  }, [songs]);

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = songs.filter((song) => {
      const matchesQuery =
        needle.length === 0 ||
        song.title.toLowerCase().includes(needle) ||
        song.composer.toLowerCase().includes(needle) ||
        (song.arranger?.toLowerCase().includes(needle) ?? false);
      const matchesPart =
        part === "all" || song.vocalParts.some((vocalPart) => vocalPart.name === part);
      return matchesQuery && matchesPart;
    });

    return filtered.sort((leftSong, rightSong) => {
      const left = sort === "title" ? leftSong.title : leftSong.composer;
      const right = sort === "title" ? rightSong.title : rightSong.composer;
      return left.localeCompare(right);
    });
  }, [part, query, songs, sort]);

  return (
    <div>
      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_13rem_11rem]">
        <div>
          <label htmlFor="song-filter" className="mb-1.5 block text-sm font-semibold">
            Search
          </label>
          <input
            id="song-filter"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Title, composer, or arranger"
            className={fieldClassName}
          />
        </div>
        <div>
          <label htmlFor="part-filter" className="mb-1.5 block text-sm font-semibold">
            Vocal section
          </label>
          <select
            id="part-filter"
            value={part}
            onChange={(event) => setPart(event.target.value)}
            className={fieldClassName}
          >
            <option value="all">All sections</option>
            {partNames.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="sort-order" className="mb-1.5 block text-sm font-semibold">
            Sort
          </label>
          <select
            id="sort-order"
            value={sort}
            onChange={(event) => setSort(event.target.value as "title" | "composer")}
            className={fieldClassName}
          >
            <option value="title">Title</option>
            <option value="composer">Composer</option>
          </select>
        </div>
      </div>

      <p className="mt-4 text-sm text-muted" aria-live="polite">
        {visible.length} {visible.length === 1 ? "song" : "songs"}
      </p>

      {visible.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-line bg-card px-5 py-10 text-center text-muted">
          No songs match this search and filter.
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2">
          {visible.map((song) => (
            <li key={song.id}>
              <SongCard
                song={song}
                categoryName={showCategory ? categoryNames[song.categorySlug] : undefined}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

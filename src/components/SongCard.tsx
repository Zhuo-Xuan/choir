import Link from "next/link";
import type { Song } from "@/types/library";

export function SongCard({
  song,
  categoryName,
}: {
  song: Song;
  categoryName?: string;
}) {
  return (
    <Link
      href={`/song/${song.id}`}
      className="flex h-full flex-col rounded-2xl border border-line bg-card p-5 shadow-sm hover:border-pine"
    >
      {categoryName ? <p className="text-sm font-semibold text-pine">{categoryName}</p> : null}
      <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">{song.title}</h3>
      <p className="mt-2 text-sm leading-6 text-muted">
        {song.composer}
        {song.arranger ? ` · Arr. ${song.arranger}` : ""}
      </p>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="Vocal sections">
        {song.vocalParts.map((part) => (
          <li
            key={part.id}
            className="rounded-full bg-foam px-2.5 py-1 text-xs font-semibold text-pine-deep"
          >
            {part.name}
          </li>
        ))}
      </ul>
      <span className="mt-5 text-sm font-semibold text-pine">View song</span>
    </Link>
  );
}

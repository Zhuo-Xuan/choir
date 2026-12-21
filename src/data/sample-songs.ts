import type { Song } from "@/types/library";

/**
 * Built-in practice songs. The local library now uses imported choir PDFs
 * from data/local instead of these samples.
 *
 * Published uploads are added by src/lib/library.ts.
 * You can add another sample while testing: copy an object, give it a new
 * `id`, and set `categorySlug` to one of the slugs in src/config/categories.ts.
 * Only list vocal parts that exist for that song.
 */
export const sampleSongs: Song[] = [];

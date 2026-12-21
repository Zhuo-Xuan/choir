import { choirCategories } from "@/config/categories";
import { sampleSongs } from "@/data/sample-songs";
import { isSupabaseConfigured } from "@/lib/env";
import { localPublishedSongs } from "@/lib/data/local-store";
import { supabasePublishedSongs } from "@/lib/data/supabase-store";
import type { ChoirCategory, ChoirCategorySummary, Song, VocalPart } from "@/types/library";

const categorySlugs = new Set(choirCategories.map((category) => category.slug));
const songIds = new Set<string>();

for (const song of sampleSongs) {
  if (songIds.has(song.id)) {
    throw new Error(`Two sample songs use the id "${song.id}". Each id must be unique.`);
  }
  songIds.add(song.id);

  if (!categorySlugs.has(song.categorySlug)) {
    throw new Error(
      `Sample song "${song.id}" uses unknown category "${song.categorySlug}". Use a slug from src/config/categories.ts.`,
    );
  }

  if (song.vocalParts.length === 0) {
    throw new Error(`Sample song "${song.id}" needs at least one vocal part.`);
  }
}

function withSampleFiles(song: Song): Song {
  return {
    ...song,
    source: "sample",
    vocalParts: song.vocalParts.map((part) => ({
      ...part,
      musicxmlUrl: `/scores/${song.id}/${part.id}.musicxml`,
      midiUrl: `/scores/${song.id}/${part.id}.mid`,
    })),
  };
}

async function publishedSongs(): Promise<Song[]> {
  try {
    if (isSupabaseConfigured()) {
      return await supabasePublishedSongs();
    }
    const songs = await localPublishedSongs();
    return songs.map((song) => ({
      id: song.id,
      title: song.title,
      composer: song.composer,
      arranger: song.arranger,
      description: song.description,
      categorySlug: song.categorySlug,
      source: "published" as const,
      vocalParts: song.parts.map((part) => ({
        id: part.id,
        name: part.partName,
        musicxmlUrl: part.musicxmlPath
          ? `/api/files?path=${encodeURIComponent(part.musicxmlPath)}`
          : undefined,
        midiUrl: part.midiPath ? `/api/files?path=${encodeURIComponent(part.midiPath)}` : undefined,
      })),
    }));
  } catch {
    return [];
  }
}

export function getCategories(): ChoirCategory[] {
  return [...choirCategories].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name),
  );
}

export async function getSongs(): Promise<Song[]> {
  return [...sampleSongs.map(withSampleFiles), ...(await publishedSongs())];
}

export async function getCategoriesWithCounts(): Promise<ChoirCategorySummary[]> {
  const songs = await getSongs();
  return getCategories().map((category) => ({
    ...category,
    songCount: songs.filter((song) => song.categorySlug === category.slug).length,
  }));
}

export function getCategory(slug: string): ChoirCategory | undefined {
  return choirCategories.find((category) => category.slug === slug);
}

export async function getSongsForCategory(slug: string): Promise<Song[]> {
  return (await getSongs()).filter((song) => song.categorySlug === slug);
}

export async function getSong(id: string): Promise<Song | undefined> {
  return (await getSongs()).find((song) => song.id === id);
}

export async function searchSongs(query: string): Promise<Song[]> {
  const songs = await getSongs();
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return songs;
  }

  return songs.filter((song) => {
    const haystack = [song.title, song.composer, song.arranger ?? ""].join(" ").toLowerCase();
    return haystack.includes(needle);
  });
}

export function categoryNameMap(): Record<string, string> {
  return Object.fromEntries(choirCategories.map((category) => [category.slug, category.name]));
}

export function partFileUrls(part: VocalPart): { musicxmlUrl?: string; midiUrl?: string } {
  return { musicxmlUrl: part.musicxmlUrl, midiUrl: part.midiUrl };
}

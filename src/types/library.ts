/**
 * Shared shapes for choir categories and songs.
 * Pages use these types so they do not depend on whether a record came
 * from the built-in library, local storage, or Supabase.
 */

export type ChoirCategory = {
  /** Used in the address, for example /choir/category-1. Keep this stable. */
  slug: string;
  name: string;
  description: string;
  /** Lower numbers are shown first. */
  displayOrder: number;
};

export type ChoirCategorySummary = ChoirCategory & {
  songCount: number;
};

export type VocalPart = {
  /** Used in the practice address, for example ?part=soprano. */
  id: string;
  name: string;
  musicxmlUrl?: string;
  midiUrl?: string;
};

export type Song = {
  /** Used in the address, for example /song/evening-prayer. */
  id: string;
  title: string;
  composer: string;
  /** Null when nobody is credited as arranger. */
  arranger: string | null;
  description: string;
  categorySlug: string;
  /** Only the sections that exist for this song. */
  vocalParts: VocalPart[];
  source?: "sample" | "published";
};

export type ProcessingStatus =
  | "uploaded"
  | "processing"
  | "review"
  | "ready"
  | "failed";

export type UserScore = {
  id: string;
  userId: string;
  title: string;
  composer: string;
  arranger: string | null;
  categorySlug: string;
  originalPdfPath: string;
  musicxmlPath: string | null;
  processingStatus: ProcessingStatus;
  processingError: string | null;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
  parts: ExtractedPart[];
};

export type ExtractedPart = {
  id: string;
  scoreId: string;
  partName: string;
  musicxmlPath: string | null;
  midiPath: string | null;
  pdfPath: string | null;
};

export type PracticeSession = {
  id: string;
  userId: string;
  songId: string | null;
  userScoreId: string | null;
  vocalPartId: string | null;
  songTitle: string;
  partName: string;
  practiceDuration: number;
  playbackSpeed: number;
  evaluationEnabled: boolean;
  createdAt: string;
};

export type AccountProfile = {
  id: string;
  username: string;
  createdAt: string;
};

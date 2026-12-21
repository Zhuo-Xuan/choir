import { createServiceSupabase, createServerSupabase } from "@/lib/supabase/server";
import { hashSecret, verifySecret } from "@/lib/data/crypto";
import { createRecoveryCode, normalizeRecoveryCode, normalizeUsername } from "@/lib/username";
import type {
  AccountProfile,
  ExtractedPart,
  PracticeSession,
  ProcessingStatus,
  Song,
  UserScore,
} from "@/types/library";

function asStatus(value: string): ProcessingStatus {
  if (
    value === "uploaded" ||
    value === "processing" ||
    value === "review" ||
    value === "ready" ||
    value === "failed"
  ) {
    return value;
  }
  return "failed";
}

export async function supabaseCurrentProfile(): Promise<AccountProfile | null> {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return null;
  }
  const { data } = await supabase
    .from("profiles")
    .select("id, username, created_at")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (!data) {
    return null;
  }
  return { id: data.id, username: data.username, createdAt: data.created_at };
}

export async function supabaseUsernameAvailable(username: string): Promise<boolean> {
  const admin = createServiceSupabase();
  const { data } = await admin
    .from("profiles")
    .select("id")
    .ilike("username", username.trim())
    .maybeSingle();
  return !data;
}

export async function supabaseCreateAccount(username: string): Promise<{
  profile: AccountProfile;
  recoveryCode: string;
}> {
  const supabase = await createServerSupabase();
  const { data: auth, error: authError } = await supabase.auth.signInAnonymously();
  if (authError || !auth.user) {
    throw new Error(authError?.message || "Could not create an anonymous session.");
  }

  const available = await supabaseUsernameAvailable(username);
  if (!available) {
    throw new Error("That username is already taken.");
  }

  const { error: profileError } = await supabase.from("profiles").insert({
    id: auth.user.id,
    username: username.trim(),
  });
  if (profileError) {
    throw new Error(profileError.message);
  }

  const recoveryCode = createRecoveryCode();
  const admin = createServiceSupabase();
  const { error: secretError } = await admin.from("account_secrets").insert({
    user_id: auth.user.id,
    recovery_hash: hashSecret(normalizeRecoveryCode(recoveryCode)),
  });
  if (secretError) {
    throw new Error(secretError.message);
  }

  return {
    profile: {
      id: auth.user.id,
      username: username.trim(),
      createdAt: new Date().toISOString(),
    },
    recoveryCode,
  };
}

export async function supabaseLogin(username: string): Promise<
  | { status: "ok"; profile: AccountProfile }
  | { status: "needs-recovery" }
  | { status: "unknown" }
> {
  const current = await supabaseCurrentProfile();
  const admin = createServiceSupabase();
  const { data } = await admin
    .from("profiles")
    .select("id, username, created_at")
    .ilike("username", username.trim())
    .maybeSingle();
  if (!data) {
    return { status: "unknown" };
  }
  if (current && current.id === data.id) {
    return {
      status: "ok",
      profile: { id: data.id, username: data.username, createdAt: data.created_at },
    };
  }
  return { status: "needs-recovery" };
}

export async function supabaseRecover(
  username: string,
  recoveryCode: string,
): Promise<AccountProfile> {
  const admin = createServiceSupabase();
  const { data: profile } = await admin
    .from("profiles")
    .select("id, username, created_at")
    .ilike("username", username.trim())
    .maybeSingle();
  if (!profile) {
    throw new Error("The username or recovery code is not correct.");
  }
  const { data: secret } = await admin
    .from("account_secrets")
    .select("recovery_hash")
    .eq("user_id", profile.id)
    .maybeSingle();
  if (!secret || !verifySecret(normalizeRecoveryCode(recoveryCode), secret.recovery_hash)) {
    throw new Error("The username or recovery code is not correct.");
  }

  const supabase = await createServerSupabase();
  const { data: auth, error } = await supabase.auth.signInAnonymously();
  if (error || !auth.user) {
    throw new Error(error?.message || "Could not start a session on this device.");
  }

  const newId = auth.user.id;
  await admin.from("profiles").update({ id: newId }).eq("id", profile.id);
  await admin.from("account_secrets").update({ user_id: newId }).eq("user_id", profile.id);
  await admin.from("user_scores").update({ user_id: newId }).eq("user_id", profile.id);
  await admin.from("practice_sessions").update({ user_id: newId }).eq("user_id", profile.id);
  await admin.from("songs").update({ owner_id: newId }).eq("owner_id", profile.id);

  return { id: newId, username: profile.username, createdAt: profile.created_at };
}

export async function supabasePublishedSongs(): Promise<Song[]> {
  const supabase = await createServerSupabase();
  const { data: categories } = await supabase.from("choir_categories").select("id, slug");
  const slugById = new Map((categories ?? []).map((category) => [category.id, category.slug]));
  const { data: songs } = await supabase
    .from("songs")
    .select("id, title, composer, arranger, description, category_id, is_published")
    .eq("is_published", true);
  if (!songs) {
    return [];
  }
  const { data: parts } = await supabase
    .from("vocal_parts")
    .select("id, song_id, part_name, musicxml_path, midi_path, display_order")
    .order("display_order");

  return songs.map((song) => ({
    id: song.id,
    title: song.title,
    composer: song.composer,
    arranger: song.arranger,
    description: song.description ?? "",
    categorySlug: slugById.get(song.category_id) ?? "chamber-choir",
    source: "published" as const,
    vocalParts: (parts ?? [])
      .filter((part) => part.song_id === song.id)
      .map((part) => ({
        id: part.id,
        name: part.part_name,
        musicxmlUrl: part.musicxml_path
          ? `/api/files?bucket=public-scores&path=${encodeURIComponent(part.musicxml_path)}`
          : undefined,
        midiUrl: part.midi_path
          ? `/api/files?bucket=public-scores&path=${encodeURIComponent(part.midi_path)}`
          : undefined,
      })),
  }));
}

export async function supabaseListScores(userId: string): Promise<UserScore[]> {
  const supabase = await createServerSupabase();
  const { data: scores } = await supabase
    .from("user_scores")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  const { data: parts } = await supabase.from("extracted_parts").select("*");
  const { data: categories } = await supabase.from("choir_categories").select("id, slug");
  const slugById = new Map((categories ?? []).map((category) => [category.id, category.slug]));

  return (scores ?? []).map((score) => ({
    id: score.id,
    userId: score.user_id,
    title: score.title,
    composer: score.composer,
    arranger: score.arranger,
    categorySlug: score.category_id
      ? (slugById.get(score.category_id) ?? "chamber-choir")
      : "chamber-choir",
    originalPdfPath: score.original_pdf_path,
    musicxmlPath: score.musicxml_path,
    processingStatus: asStatus(score.processing_status),
    processingError: score.processing_error,
    isPublished: score.is_published,
    createdAt: score.created_at,
    updatedAt: score.updated_at,
    parts: ((parts ?? []) as ExtractedPart[] | Array<Record<string, string | null>>)
      .filter((part) => ("score_id" in part ? part.score_id : part.scoreId) === score.id)
      .map((part) =>
        "score_id" in part
          ? {
              id: String(part.id),
              scoreId: String(part.score_id),
              partName: String(part.part_name),
              musicxmlPath: part.musicxml_path,
              midiPath: part.midi_path,
              pdfPath: part.pdf_path,
            }
          : (part as ExtractedPart),
      ),
  }));
}

export async function supabaseRecentPractice(userId: string): Promise<PracticeSession[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("practice_sessions")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  return (data ?? []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    songId: row.song_id,
    userScoreId: row.user_score_id,
    vocalPartId: row.vocal_part_id,
    songTitle: row.song_title ?? "Practice session",
    partName: row.part_name ?? "",
    practiceDuration: row.practice_duration,
    playbackSpeed: Number(row.playback_speed),
    evaluationEnabled: row.evaluation_enabled,
    createdAt: row.created_at,
  }));
}

export { normalizeUsername };

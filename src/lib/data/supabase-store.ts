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

function throwIfError(error: { message: string } | null, fallback: string): void {
  if (error) {
    throw new Error(error.message || fallback);
  }
}

export async function supabaseCurrentProfile(): Promise<AccountProfile | null> {
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    return null;
  }

  // Read with the service role after the session user is verified. A missing
  // SELECT grant or a stale row-level policy should not look like a logout.
  const admin = createServiceSupabase();
  const { data, error } = await admin
    .from("profiles")
    .select("id, username, created_at")
    .eq("id", auth.user.id)
    .maybeSingle();
  if (error || !data) {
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
  if (newId !== profile.id) {
    await moveProfileToUser(admin, profile, newId);
  }

  const current = await supabaseCurrentProfile();
  if (!current) {
    throw new Error("The recovery code was accepted, but this browser could not stay signed in.");
  }
  return current;
}

async function moveProfileToUser(
  admin: ReturnType<typeof createServiceSupabase>,
  profile: { id: string; username: string; created_at: string },
  newId: string,
): Promise<void> {
  // profiles.id is the primary key, and other tables point at it without
  // ON UPDATE CASCADE. Create the new row first, move the child rows, then
  // remove the old row and restore the username.
  const temporaryUsername = `t${newId.replace(/-/g, "").slice(0, 19)}`;
  const { error: insertError } = await admin.from("profiles").insert({
    id: newId,
    username: temporaryUsername,
    created_at: profile.created_at,
  });
  throwIfError(insertError, "Could not attach this account to the new session.");

  const { error: secretError } = await admin
    .from("account_secrets")
    .update({ user_id: newId })
    .eq("user_id", profile.id);
  throwIfError(secretError, "Could not move the recovery code to the new session.");

  const { error: scoresError } = await admin
    .from("user_scores")
    .update({ user_id: newId })
    .eq("user_id", profile.id);
  throwIfError(scoresError, "Could not move saved scores to the new session.");

  const { error: practiceError } = await admin
    .from("practice_sessions")
    .update({ user_id: newId })
    .eq("user_id", profile.id);
  throwIfError(practiceError, "Could not move practice history to the new session.");

  const { error: songsError } = await admin
    .from("songs")
    .update({ owner_id: newId })
    .eq("owner_id", profile.id);
  throwIfError(songsError, "Could not move published songs to the new session.");

  const { error: deleteError } = await admin.from("profiles").delete().eq("id", profile.id);
  throwIfError(deleteError, "Could not finish moving this account to the new session.");

  const { error: renameError } = await admin
    .from("profiles")
    .update({ username: profile.username })
    .eq("id", newId);
  throwIfError(renameError, "Could not restore the username on the new session.");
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

export async function supabaseSavePractice(session: PracticeSession): Promise<void> {
  try {
    await supabaseReplacePractice(session);
  } catch {
    const supabase = await createServerSupabase();
    const { error } = await supabase.from("practice_sessions").insert({
      user_id: session.userId,
      song_id: session.songId,
      user_score_id: session.userScoreId,
      vocal_part_id: session.vocalPartId,
      song_title: session.songTitle,
      part_name: session.partName,
      practice_duration: session.practiceDuration,
      playback_speed: session.playbackSpeed,
      evaluation_enabled: session.evaluationEnabled,
    });
    if (error) {
      throw new Error(error.message);
    }
  }
}

async function supabaseReplacePractice(session: PracticeSession): Promise<void> {
  const admin = createServiceSupabase();
  let lookup = admin
    .from("practice_sessions")
    .select("id")
    .eq("user_id", session.userId)
    .order("created_at", { ascending: false })
    .limit(1);
  lookup = session.userScoreId
    ? lookup.eq("user_score_id", session.userScoreId)
    : lookup.eq("song_id", session.songId);
  if (session.vocalPartId) {
    lookup = lookup.eq("vocal_part_id", session.vocalPartId);
  }

  const { data: existing, error: lookupError } = await lookup.maybeSingle();
  if (lookupError) {
    throw new Error(lookupError.message);
  }

  const row = {
    user_id: session.userId,
    song_id: session.songId,
    user_score_id: session.userScoreId,
    vocal_part_id: session.vocalPartId,
    song_title: session.songTitle,
    part_name: session.partName,
    practice_duration: session.practiceDuration,
    playback_speed: session.playbackSpeed,
    evaluation_enabled: session.evaluationEnabled,
    created_at: session.createdAt,
  };

  if (existing) {
    const { error } = await admin.from("practice_sessions").update(row).eq("id", existing.id);
    if (error) {
      throw new Error(error.message);
    }
    let extras = admin.from("practice_sessions").delete().eq("user_id", session.userId).neq("id", existing.id);
    extras = session.userScoreId
      ? extras.eq("user_score_id", session.userScoreId)
      : extras.eq("song_id", session.songId);
    if (session.vocalPartId) {
      extras = extras.eq("vocal_part_id", session.vocalPartId);
    }
    await extras;
    return;
  }

  const { error } = await admin.from("practice_sessions").insert(row);
  if (error) {
    throw new Error(error.message);
  }
}

export async function supabaseRecentPractice(userId: string): Promise<PracticeSession[]> {
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("practice_sessions")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(40);
  const seen = new Set<string>();
  const recent: PracticeSession[] = [];
  for (const row of data ?? []) {
    const key = `${row.user_score_id ?? row.song_id}:${row.vocal_part_id ?? ""}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    recent.push({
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
    });
    if (recent.length === 6) {
      break;
    }
  }
  return recent;
}

export async function supabaseOwnsPublishedSong(songId: string, userId: string): Promise<boolean> {
  const admin = createServiceSupabase();
  const { data } = await admin
    .from("songs")
    .select("id")
    .eq("id", songId)
    .eq("owner_id", userId)
    .eq("is_published", true)
    .maybeSingle();
  return Boolean(data);
}

export async function supabaseDeletePublishedSong(songId: string, userId: string): Promise<void> {
  const admin = createServiceSupabase();
  const { data: song, error: songError } = await admin
    .from("songs")
    .select("id, owner_id, published_from_score_id")
    .eq("id", songId)
    .eq("is_published", true)
    .maybeSingle();
  if (songError) {
    throw new Error(songError.message);
  }
  if (!song || song.owner_id !== userId) {
    throw new Error("Only the person who published this score can delete it.");
  }

  const { data: parts } = await admin
    .from("vocal_parts")
    .select("musicxml_path, midi_path")
    .eq("song_id", songId);
  const paths = (parts ?? []).flatMap((part) =>
    [part.musicxml_path, part.midi_path].filter((path): path is string => Boolean(path)),
  );
  if (paths.length > 0) {
    await admin.storage.from("public-scores").remove(paths);
  }

  const { error: partsError } = await admin.from("vocal_parts").delete().eq("song_id", songId);
  if (partsError) {
    throw new Error(partsError.message);
  }
  const { error: deleteError } = await admin.from("songs").delete().eq("id", songId);
  if (deleteError) {
    throw new Error(deleteError.message);
  }
  if (song.published_from_score_id) {
    await admin
      .from("user_scores")
      .update({ is_published: false })
      .eq("id", song.published_from_score_id);
  }
}

export async function supabaseDeletePublishedSongsForScore(scoreId: string, userId: string): Promise<void> {
  const admin = createServiceSupabase();
  const { data: songs } = await admin
    .from("songs")
    .select("id")
    .eq("published_from_score_id", scoreId)
    .eq("owner_id", userId);
  for (const song of songs ?? []) {
    await supabaseDeletePublishedSong(song.id, userId);
  }
}

export async function supabaseDeleteScore(scoreId: string, userId: string): Promise<void> {
  const admin = createServiceSupabase();
  const { data: score, error: scoreError } = await admin
    .from("user_scores")
    .select("id")
    .eq("id", scoreId)
    .eq("user_id", userId)
    .maybeSingle();
  throwIfError(scoreError, "Could not look up this score.");
  if (!score) {
    throw new Error("Score not found.");
  }

  await supabaseDeletePublishedSongsForScore(scoreId, userId);

  // Practice rows for a personal score store only user_score_id. The table
  // requires song_id or user_score_id, so deleting the score cannot merely
  // clear that foreign key.
  const { error: practiceError } = await admin
    .from("practice_sessions")
    .delete()
    .eq("user_id", userId)
    .eq("user_score_id", scoreId);
  throwIfError(practiceError, "Could not remove practice history for this score.");

  const { error: partsError } = await admin.from("extracted_parts").delete().eq("score_id", scoreId);
  throwIfError(partsError, "Could not remove the saved vocal parts.");

  const { error: deleteError } = await admin
    .from("user_scores")
    .delete()
    .eq("id", scoreId)
    .eq("user_id", userId);
  throwIfError(deleteError, "Could not delete the score.");

  const { data: remaining, error: remainingError } = await admin
    .from("user_scores")
    .select("id")
    .eq("id", scoreId)
    .maybeSingle();
  throwIfError(remainingError, "Could not confirm that the score was deleted.");
  if (remaining) {
    throw new Error("Could not delete the score.");
  }
}

export { normalizeUsername };

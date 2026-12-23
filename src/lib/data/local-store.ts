import { copyFile, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { choirCategories } from "@/config/categories";
import { hashSecret, hashToken, newId, randomToken, verifySecret } from "@/lib/data/crypto";
import { DATA_ROOT, DB_PATH, FILES_ROOT } from "@/lib/data/paths";
import { createRecoveryCode, normalizeRecoveryCode, normalizeUsername } from "@/lib/username";
import type {
  AccountProfile,
  ExtractedPart,
  PracticeSession,
  ProcessingStatus,
  UserScore,
} from "@/types/library";

type StoredProfile = AccountProfile & {
  recoveryHash: string;
};

type StoredSession = {
  tokenHash: string;
  userId: string;
  createdAt: string;
};

type StoredSong = {
  id: string;
  title: string;
  composer: string;
  arranger: string | null;
  description: string;
  categorySlug: string;
  isPublished: boolean;
  ownerId: string | null;
  publishedFromScoreId: string | null;
  createdAt: string;
};

type StoredVocalPart = {
  id: string;
  songId: string;
  partName: string;
  musicxmlPath: string | null;
  midiPath: string | null;
  displayOrder: number;
};

type LocalDb = {
  profiles: StoredProfile[];
  sessions: StoredSession[];
  songs: StoredSong[];
  vocalParts: StoredVocalPart[];
  userScores: UserScore[];
  extractedParts: ExtractedPart[];
  practiceSessions: PracticeSession[];
};

const emptyDb = (): LocalDb => ({
  profiles: [],
  sessions: [],
  songs: [],
  vocalParts: [],
  userScores: [],
  extractedParts: [],
  practiceSessions: [],
});

async function ensureStore(): Promise<void> {
  await mkdir(DATA_ROOT, { recursive: true });
  await mkdir(FILES_ROOT, { recursive: true });
}

let writeChain: Promise<void> = Promise.resolve();

async function readDb(): Promise<LocalDb> {
  await ensureStore();
  try {
    const raw = await readFile(DB_PATH, "utf8");
    return { ...emptyDb(), ...JSON.parse(raw) } as LocalDb;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") {
      const db = emptyDb();
      await writeDb(db);
      return db;
    }
    throw error;
  }
}

async function writeDb(db: LocalDb): Promise<void> {
  const run = writeChain.then(() => writeDbNow(db), () => writeDbNow(db));
  writeChain = run.then(
    () => undefined,
    () => undefined,
  );
  await run;
}

async function writeDbNow(db: LocalDb): Promise<void> {
  await ensureStore();
  const tempPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  const payload = JSON.stringify(db, null, 2);
  await writeFile(tempPath, payload, "utf8");
  try {
    await copyFile(tempPath, DB_PATH);
  } finally {
    await unlink(tempPath).catch(() => undefined);
  }
}

export async function localUsernameAvailable(username: string): Promise<boolean> {
  const db = await readDb();
  const needle = normalizeUsername(username);
  return !db.profiles.some((profile) => normalizeUsername(profile.username) === needle);
}

export async function localCreateAccount(username: string): Promise<{
  profile: AccountProfile;
  recoveryCode: string;
  sessionToken: string;
}> {
  const db = await readDb();
  const needle = normalizeUsername(username);
  if (db.profiles.some((profile) => normalizeUsername(profile.username) === needle)) {
    throw new Error("That username is already taken.");
  }

  const recoveryCode = createRecoveryCode();
  const profile: StoredProfile = {
    id: newId(),
    username: username.trim(),
    createdAt: new Date().toISOString(),
    recoveryHash: hashSecret(normalizeRecoveryCode(recoveryCode)),
  };
  const sessionToken = randomToken();
  db.profiles.push(profile);
  db.sessions.push({
    tokenHash: hashToken(sessionToken),
    userId: profile.id,
    createdAt: new Date().toISOString(),
  });
  await writeDb(db);
  return {
    profile: { id: profile.id, username: profile.username, createdAt: profile.createdAt },
    recoveryCode,
    sessionToken,
  };
}

export async function localProfileBySession(token: string | undefined): Promise<AccountProfile | null> {
  if (!token) {
    return null;
  }
  const db = await readDb();
  const session = db.sessions.find((item) => item.tokenHash === hashToken(token));
  if (!session) {
    return null;
  }
  const profile = db.profiles.find((item) => item.id === session.userId);
  return profile
    ? { id: profile.id, username: profile.username, createdAt: profile.createdAt }
    : null;
}

export async function localLogin(username: string, sessionToken: string | undefined): Promise<
  | { status: "ok"; profile: AccountProfile }
  | { status: "needs-recovery" }
  | { status: "unknown" }
> {
  const db = await readDb();
  const profile = db.profiles.find(
    (item) => normalizeUsername(item.username) === normalizeUsername(username),
  );
  if (!profile) {
    return { status: "unknown" };
  }
  const current = await localProfileBySession(sessionToken);
  if (current && current.id === profile.id) {
    return {
      status: "ok",
      profile: { id: profile.id, username: profile.username, createdAt: profile.createdAt },
    };
  }
  return { status: "needs-recovery" };
}

export async function localRecover(
  username: string,
  recoveryCode: string,
): Promise<{ profile: AccountProfile; sessionToken: string }> {
  const db = await readDb();
  const profile = db.profiles.find(
    (item) => normalizeUsername(item.username) === normalizeUsername(username),
  );
  if (!profile || !verifySecret(normalizeRecoveryCode(recoveryCode), profile.recoveryHash)) {
    throw new Error("The username or recovery code is not correct.");
  }
  const sessionToken = randomToken();
  db.sessions = db.sessions.filter((session) => session.userId !== profile.id);
  db.sessions.push({
    tokenHash: hashToken(sessionToken),
    userId: profile.id,
    createdAt: new Date().toISOString(),
  });
  await writeDb(db);
  return {
    profile: { id: profile.id, username: profile.username, createdAt: profile.createdAt },
    sessionToken,
  };
}

export async function localLogout(token: string | undefined): Promise<void> {
  if (!token) {
    return;
  }
  const db = await readDb();
  db.sessions = db.sessions.filter((session) => session.tokenHash !== hashToken(token));
  await writeDb(db);
}

export async function localWriteFile(relativePath: string, bytes: Buffer): Promise<string> {
  const fullPath = path.join(FILES_ROOT, relativePath);
  await mkdir(path.dirname(fullPath), { recursive: true });
  await writeFile(fullPath, bytes);
  return relativePath.replaceAll("\\", "/");
}

export async function localReadFile(relativePath: string): Promise<Buffer> {
  const safe = relativePath.replaceAll("\\", "/");
  if (safe.includes("..")) {
    throw new Error("Invalid file path.");
  }
  return readFile(path.join(FILES_ROOT, safe));
}

export async function localCreateScore(input: {
  userId: string;
  title: string;
  composer: string;
  arranger: string | null;
  categorySlug: string;
  pdfBytes: Buffer;
  filename: string;
}): Promise<UserScore> {
  const db = await readDb();
  const id = newId();
  const pdfPath = await localWriteFile(
    `${input.userId}/${id}/original.pdf`,
    input.pdfBytes,
  );
  const now = new Date().toISOString();
  const score: UserScore = {
    id,
    userId: input.userId,
    title: input.title,
    composer: input.composer,
    arranger: input.arranger,
    categorySlug: input.categorySlug,
    originalPdfPath: pdfPath,
    musicxmlPath: null,
    processingStatus: "uploaded",
    processingError: null,
    isPublished: false,
    createdAt: now,
    updatedAt: now,
    parts: [],
  };
  db.userScores.push(score);
  await writeDb(db);
  return score;
}

export async function localListScores(userId: string): Promise<UserScore[]> {
  const db = await readDb();
  return db.userScores
    .filter((score) => score.userId === userId)
    .map((score) => ({
      ...score,
      parts: db.extractedParts.filter((part) => part.scoreId === score.id),
    }))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));
}

export async function localGetScore(scoreId: string): Promise<UserScore | null> {
  const db = await readDb();
  const score = db.userScores.find((item) => item.id === scoreId);
  if (!score) {
    return null;
  }
  return {
    ...score,
    parts: db.extractedParts.filter((part) => part.scoreId === score.id),
  };
}

export async function localUpdateScore(
  scoreId: string,
  patch: Partial<
    Pick<
      UserScore,
      | "musicxmlPath"
      | "processingStatus"
      | "processingError"
      | "isPublished"
      | "title"
      | "composer"
      | "arranger"
    >
  >,
): Promise<UserScore> {
  const db = await readDb();
  const score = db.userScores.find((item) => item.id === scoreId);
  if (!score) {
    throw new Error("Score not found.");
  }
  Object.assign(score, patch, { updatedAt: new Date().toISOString() });
  await writeDb(db);
  return {
    ...score,
    parts: db.extractedParts.filter((part) => part.scoreId === score.id),
  };
}

export async function localReplaceParts(
  scoreId: string,
  parts: Array<{
    partName: string;
    musicxml: string;
    midi: Buffer;
  }>,
  userId: string,
): Promise<ExtractedPart[]> {
  const db = await readDb();
  db.extractedParts = db.extractedParts.filter((part) => part.scoreId !== scoreId);
  const saved: ExtractedPart[] = [];
  for (const [index, part] of parts.entries()) {
    const id = newId();
    const slug = `${index + 1}`;
    const musicxmlPath = await localWriteFile(
      `${userId}/${scoreId}/parts/${slug}.musicxml`,
      Buffer.from(part.musicxml, "utf8"),
    );
    const midiPath = await localWriteFile(
      `${userId}/${scoreId}/parts/${slug}.mid`,
      part.midi,
    );
    const record: ExtractedPart = {
      id,
      scoreId,
      partName: part.partName,
      musicxmlPath,
      midiPath,
      pdfPath: null,
    };
    db.extractedParts.push(record);
    saved.push(record);
  }
  await writeDb(db);
  return saved;
}

export async function localRenameParts(
  scoreId: string,
  names: Record<string, string>,
): Promise<void> {
  const db = await readDb();
  for (const part of db.extractedParts) {
    if (part.scoreId === scoreId && names[part.id]) {
      part.partName = names[part.id];
    }
  }
  await writeDb(db);
}

export async function localDeleteScore(scoreId: string, userId: string): Promise<void> {
  const db = await readDb();
  const score = db.userScores.find((item) => item.id === scoreId);
  if (!score || score.userId !== userId) {
    throw new Error("Score not found.");
  }
  db.userScores = db.userScores.filter((item) => item.id !== scoreId);
  db.extractedParts = db.extractedParts.filter((part) => part.scoreId !== scoreId);
  db.practiceSessions = db.practiceSessions.filter((session) => session.userScoreId !== scoreId);
  if (score.isPublished) {
    const published = db.songs.find((song) => song.publishedFromScoreId === scoreId);
    if (published) {
      db.songs = db.songs.filter((song) => song.id !== published.id);
      db.vocalParts = db.vocalParts.filter((part) => part.songId !== published.id);
    }
  }
  await writeDb(db);
}

export async function localPublishScore(scoreId: string, userId: string): Promise<string> {
  const db = await readDb();
  const score = db.userScores.find((item) => item.id === scoreId);
  if (!score || score.userId !== userId) {
    throw new Error("Score not found.");
  }
  if (score.processingStatus !== "ready") {
    throw new Error("Review and save the recognized parts before publishing.");
  }
  const existing = db.songs.find((song) => song.publishedFromScoreId === scoreId);
  if (existing) {
    score.isPublished = true;
    await writeDb(db);
    return existing.id;
  }

  const songId = newId();
  db.songs.push({
    id: songId,
    title: score.title,
    composer: score.composer,
    arranger: score.arranger,
    description: "Published from a choir member's uploaded score.",
    categorySlug: score.categorySlug,
    isPublished: true,
    ownerId: userId,
    publishedFromScoreId: scoreId,
    createdAt: new Date().toISOString(),
  });
  const parts = db.extractedParts.filter((part) => part.scoreId === scoreId);
  parts.forEach((part, index) => {
    db.vocalParts.push({
      id: newId(),
      songId,
      partName: part.partName,
      musicxmlPath: part.musicxmlPath,
      midiPath: part.midiPath,
      displayOrder: index + 1,
    });
  });
  score.isPublished = true;
  score.updatedAt = new Date().toISOString();
  await writeDb(db);
  return songId;
}

export async function localOwnsPublishedSong(songId: string, userId: string): Promise<boolean> {
  const db = await readDb();
  return db.songs.some((song) => song.id === songId && song.isPublished && song.ownerId === userId);
}

export async function localDeletePublishedSong(songId: string, userId: string): Promise<void> {
  const db = await readDb();
  const song = db.songs.find((item) => item.id === songId && item.isPublished);
  if (!song || song.ownerId !== userId) {
    throw new Error("Only the person who published this score can delete it.");
  }
  db.songs = db.songs.filter((item) => item.id !== songId);
  db.vocalParts = db.vocalParts.filter((part) => part.songId !== songId);
  if (song.publishedFromScoreId) {
    const score = db.userScores.find((item) => item.id === song.publishedFromScoreId);
    if (score) {
      score.isPublished = false;
      score.updatedAt = new Date().toISOString();
    }
  }
  await writeDb(db);
}

export async function localPublishedSongs() {
  const db = await readDb();
  return db.songs
    .filter((song) => song.isPublished)
    .map((song) => ({
      ...song,
      parts: db.vocalParts
        .filter((part) => part.songId === song.id)
        .sort((left, right) => left.displayOrder - right.displayOrder),
    }));
}

function practiceKey(session: Pick<PracticeSession, "songId" | "userScoreId" | "vocalPartId">): string {
  return `${session.userScoreId ?? session.songId}:${session.vocalPartId ?? ""}`;
}

export async function localAddPractice(session: PracticeSession): Promise<void> {
  const db = await readDb();
  const key = practiceKey(session);
  db.practiceSessions = db.practiceSessions.filter(
    (item) => item.userId !== session.userId || practiceKey(item) !== key,
  );
  db.practiceSessions.unshift(session);
  db.practiceSessions = db.practiceSessions.slice(0, 200);
  await writeDb(db);
}

export async function localRecentPractice(userId: string): Promise<PracticeSession[]> {
  const db = await readDb();
  const seen = new Set<string>();
  const recent: PracticeSession[] = [];
  for (const session of db.practiceSessions) {
    if (session.userId !== userId) {
      continue;
    }
    const key = practiceKey(session);
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    recent.push(session);
    if (recent.length === 6) {
      break;
    }
  }
  return recent;
}

export function localCategories() {
  return choirCategories;
}

export type { ProcessingStatus };

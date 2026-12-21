import { NextResponse } from "next/server";
import { isErrorResponse, requireProfile } from "@/lib/api-auth";
import { isSupabaseConfigured } from "@/lib/env";
import { localAddPractice, localRecentPractice } from "@/lib/data/local-store";
import { supabaseRecentPractice, supabaseSavePractice } from "@/lib/data/supabase-store";
import { newId } from "@/lib/data/crypto";

export async function GET() {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }
  const sessions = isSupabaseConfigured()
    ? await supabaseRecentPractice(profile.id)
    : await localRecentPractice(profile.id);
  return NextResponse.json({ sessions });
}

export async function POST(request: Request) {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }
  const body = (await request.json()) as {
    songId?: string | null;
    userScoreId?: string | null;
    vocalPartId?: string | null;
    songTitle?: string;
    partName?: string;
    practiceDuration?: number;
    playbackSpeed?: number;
    evaluationEnabled?: boolean;
  };

  const session = {
    id: newId(),
    userId: profile.id,
    songId: body.songId ?? null,
    userScoreId: body.userScoreId ?? null,
    vocalPartId: body.vocalPartId ?? null,
    songTitle: body.songTitle ?? "Practice session",
    partName: body.partName ?? "",
    practiceDuration: Math.max(0, Math.round(body.practiceDuration ?? 0)),
    playbackSpeed: body.playbackSpeed ?? 1,
    evaluationEnabled: Boolean(body.evaluationEnabled),
    createdAt: new Date().toISOString(),
  };

  try {
    if (!isSupabaseConfigured()) {
      await localAddPractice(session);
    } else {
      await supabaseSavePractice(session);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save this practice.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
  return NextResponse.json({ session });
}

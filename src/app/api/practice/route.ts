import { NextResponse } from "next/server";
import { isErrorResponse, requireProfile } from "@/lib/api-auth";
import { isSupabaseConfigured } from "@/lib/env";
import { localAddPractice, localRecentPractice } from "@/lib/data/local-store";
import { supabaseRecentPractice } from "@/lib/data/supabase-store";
import { createServerSupabase } from "@/lib/supabase/server";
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

  if (!isSupabaseConfigured()) {
    await localAddPractice(session);
    return NextResponse.json({ session });
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("practice_sessions").insert({
    user_id: profile.id,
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
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ session });
}

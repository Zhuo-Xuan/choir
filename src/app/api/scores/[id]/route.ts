import { NextResponse } from "next/server";
import { isErrorResponse, requireProfile } from "@/lib/api-auth";
import { isSupabaseConfigured } from "@/lib/env";
import { localDeleteScore, localGetScore } from "@/lib/data/local-store";
import { supabaseDeletePublishedSongsForScore, supabaseListScores } from "@/lib/data/supabase-store";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }
  const { id } = await context.params;
  if (!isSupabaseConfigured()) {
    const score = await localGetScore(id);
    if (!score || score.userId !== profile.id) {
      return NextResponse.json({ error: "Score not found." }, { status: 404 });
    }
    return NextResponse.json({ score });
  }
  const scores = await supabaseListScores(profile.id);
  const score = scores.find((item) => item.id === id);
  if (!score) {
    return NextResponse.json({ error: "Score not found." }, { status: 404 });
  }
  return NextResponse.json({ score });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }
  const { id } = await context.params;
  try {
    if (!isSupabaseConfigured()) {
      await localDeleteScore(id, profile.id);
      return NextResponse.json({ ok: true });
    }
    await supabaseDeletePublishedSongsForScore(id, profile.id);
    const supabase = await createServerSupabase();
    const { error } = await supabase.from("user_scores").delete().eq("id", id).eq("user_id", profile.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete the score.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

import { NextResponse } from "next/server";
import { isErrorResponse, requireProfile } from "@/lib/api-auth";
import { isSupabaseConfigured } from "@/lib/env";
import { localGetScore, localRenameParts, localUpdateScore } from "@/lib/data/local-store";
import { createServerSupabase } from "@/lib/supabase/server";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }
  const { id } = await context.params;
  const body = (await request.json()) as { names?: Record<string, string> };
  const names = body.names ?? {};

  if (!isSupabaseConfigured()) {
    const score = await localGetScore(id);
    if (!score || score.userId !== profile.id) {
      return NextResponse.json({ error: "Score not found." }, { status: 404 });
    }
    await localRenameParts(id, names);
    const updated = await localUpdateScore(id, { processingStatus: "ready" });
    return NextResponse.json({ score: updated });
  }

  const supabase = await createServerSupabase();
  const { data: score } = await supabase
    .from("user_scores")
    .select("id")
    .eq("id", id)
    .eq("user_id", profile.id)
    .maybeSingle();
  if (!score) {
    return NextResponse.json({ error: "Score not found." }, { status: 404 });
  }
  for (const [partId, partName] of Object.entries(names)) {
    await supabase.from("extracted_parts").update({ part_name: partName }).eq("id", partId).eq("score_id", id);
  }
  await supabase.from("user_scores").update({ processing_status: "ready" }).eq("id", id);
  return NextResponse.json({ ok: true });
}

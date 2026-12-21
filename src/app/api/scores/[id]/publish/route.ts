import { NextResponse } from "next/server";
import { isErrorResponse, requireProfile } from "@/lib/api-auth";
import { isSupabaseConfigured } from "@/lib/env";
import { localPublishScore } from "@/lib/data/local-store";
import { createServerSupabase } from "@/lib/supabase/server";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }
  const { id } = await context.params;
  const body = (await request.json()) as { confirmed?: boolean; hasPermission?: boolean };
  if (!body.confirmed || !body.hasPermission) {
    return NextResponse.json(
      { error: "Confirm that you have permission to distribute this sheet music." },
      { status: 400 },
    );
  }

  try {
    if (!isSupabaseConfigured()) {
      const songId = await localPublishScore(id, profile.id);
      return NextResponse.json({ songId });
    }

    const supabase = await createServerSupabase();
    const { data: score } = await supabase
      .from("user_scores")
      .select("*")
      .eq("id", id)
      .eq("user_id", profile.id)
      .maybeSingle();
    if (!score || score.processing_status !== "ready") {
      return NextResponse.json({ error: "Save the reviewed score before publishing." }, { status: 400 });
    }
    const { data: parts } = await supabase.from("extracted_parts").select("*").eq("score_id", id);
    const songId = crypto.randomUUID();
    const { error: songError } = await supabase.from("songs").insert({
      id: songId,
      title: score.title,
      composer: score.composer,
      arranger: score.arranger,
      description: "Published from a choir member's uploaded score.",
      category_id: score.category_id,
      is_published: true,
      owner_id: profile.id,
      published_from_score_id: score.id,
    });
    if (songError) {
      throw new Error(songError.message);
    }
    for (const [index, part] of (parts ?? []).entries()) {
      const xmlPublic = `${songId}/${index + 1}.musicxml`;
      const midiPublic = `${songId}/${index + 1}.mid`;
      if (part.musicxml_path) {
        const { data: xml } = await supabase.storage.from("processed-scores").download(part.musicxml_path);
        if (xml) {
          await supabase.storage.from("public-scores").upload(xmlPublic, xml, { upsert: true });
        }
      }
      if (part.midi_path) {
        const { data: midi } = await supabase.storage.from("processed-scores").download(part.midi_path);
        if (midi) {
          await supabase.storage.from("public-scores").upload(midiPublic, midi, { upsert: true });
        }
      }
      await supabase.from("vocal_parts").insert({
        song_id: songId,
        part_name: part.part_name,
        musicxml_path: xmlPublic,
        midi_path: midiPublic,
        display_order: index + 1,
      });
    }
    await supabase.from("user_scores").update({ is_published: true }).eq("id", id);
    return NextResponse.json({ songId });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not publish the score.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

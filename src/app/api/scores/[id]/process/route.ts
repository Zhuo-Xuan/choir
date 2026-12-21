import { NextResponse } from "next/server";
import { isErrorResponse, requireProfile } from "@/lib/api-auth";
import { processingApiUrl, isSupabaseConfigured } from "@/lib/env";
import {
  localGetScore,
  localReadFile,
  localReplaceParts,
  localUpdateScore,
  localWriteFile,
} from "@/lib/data/local-store";
import { createServerSupabase } from "@/lib/supabase/server";

export const maxDuration = 300;

type ProcessResult = {
  musicxml: string;
  parts: Array<{ id: string; name: string; musicxml: string; midiBase64: string }>;
};

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }
  const { id } = await context.params;

  try {
    if (!isSupabaseConfigured()) {
      const score = await localGetScore(id);
      if (!score || score.userId !== profile.id) {
        return NextResponse.json({ error: "Score not found." }, { status: 404 });
      }
      await localUpdateScore(id, { processingStatus: "processing", processingError: null });
      const pdf = await localReadFile(score.originalPdfPath);
      const result = await sendToProcessor(pdf, "score.pdf");
      const musicxmlPath = await localWriteFile(
        `${profile.id}/${id}/full.musicxml`,
        Buffer.from(result.musicxml, "utf8"),
      );
      await localReplaceParts(
        id,
        result.parts.map((part) => ({
          partName: part.name,
          musicxml: part.musicxml,
          midi: Buffer.from(part.midiBase64, "base64"),
        })),
        profile.id,
      );
      const updated = await localUpdateScore(id, {
        musicxmlPath,
        processingStatus: "review",
        processingError: null,
      });
      return NextResponse.json({ score: updated });
    }

    const supabase = await createServerSupabase();
    const { data: score } = await supabase
      .from("user_scores")
      .select("*")
      .eq("id", id)
      .eq("user_id", profile.id)
      .maybeSingle();
    if (!score) {
      return NextResponse.json({ error: "Score not found." }, { status: 404 });
    }
    await supabase.from("user_scores").update({ processing_status: "processing" }).eq("id", id);
    const { data: file, error: downloadError } = await supabase.storage
      .from("private-scores")
      .download(score.original_pdf_path);
    if (downloadError || !file) {
      throw new Error(downloadError?.message || "Could not read the uploaded PDF.");
    }
    const result = await sendToProcessor(Buffer.from(await file.arrayBuffer()), "score.pdf");
    const musicxmlPath = `${profile.id}/${id}/full.musicxml`;
    await supabase.storage.from("processed-scores").upload(musicxmlPath, result.musicxml, {
      contentType: "application/xml",
      upsert: true,
    });
    await supabase.from("extracted_parts").delete().eq("score_id", id);
    for (const [index, part] of result.parts.entries()) {
      const xmlPath = `${profile.id}/${id}/parts/${index + 1}.musicxml`;
      const midiPath = `${profile.id}/${id}/parts/${index + 1}.mid`;
      await supabase.storage.from("processed-scores").upload(xmlPath, part.musicxml, {
        contentType: "application/xml",
        upsert: true,
      });
      await supabase.storage
        .from("processed-scores")
        .upload(midiPath, Buffer.from(part.midiBase64, "base64"), {
          contentType: "audio/midi",
          upsert: true,
        });
      await supabase.from("extracted_parts").insert({
        score_id: id,
        part_name: part.name,
        musicxml_path: xmlPath,
        midi_path: midiPath,
      });
    }
    await supabase
      .from("user_scores")
      .update({
        musicxml_path: musicxmlPath,
        processing_status: "review",
        processing_error: null,
      })
      .eq("id", id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Processing failed.";
    if (!isSupabaseConfigured()) {
      await localUpdateScore(id, { processingStatus: "failed", processingError: message });
    } else {
      const supabase = await createServerSupabase();
      await supabase
        .from("user_scores")
        .update({ processing_status: "failed", processing_error: message })
        .eq("id", id);
    }
    return NextResponse.json({ error: message }, { status: 422 });
  }
}

async function sendToProcessor(pdf: Buffer, filename: string): Promise<ProcessResult> {
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(pdf)], { type: "application/pdf" }), filename);
  const response = await fetch(`${processingApiUrl()}/process`, {
    method: "POST",
    body: form,
  });
  const payload = (await response.json()) as ProcessResult & { detail?: string };
  if (!response.ok) {
    throw new Error(payload.detail || "The music-processing service could not read this score.");
  }
  return payload;
}

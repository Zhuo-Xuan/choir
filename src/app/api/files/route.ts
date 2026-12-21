import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { localGetScore, localPublishedSongs, localReadFile } from "@/lib/data/local-store";
import { createServerSupabase } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const filePath = url.searchParams.get("path");
  const bucket = url.searchParams.get("bucket");
  if (!filePath || filePath.includes("..")) {
    return NextResponse.json({ error: "Missing file path." }, { status: 400 });
  }

  if (isSupabaseConfigured()) {
    const supabase = await createServerSupabase();
    const targetBucket = bucket || "processed-scores";
    const { data, error } = await supabase.storage.from(targetBucket).download(filePath);
    if (error || !data) {
      return NextResponse.json({ error: "File not found." }, { status: 404 });
    }
    return new NextResponse(data, {
      headers: {
        "Content-Type": contentType(filePath),
        "Cache-Control": targetBucket === "public-scores" ? "public, max-age=3600" : "private",
      },
    });
  }

  const profile = await getCurrentProfile();
  const published = await localPublishedSongs();
  const isPublic = published.some((song) =>
    song.parts.some((part) => part.musicxmlPath === filePath || part.midiPath === filePath),
  );
  if (!isPublic) {
    if (!profile || !filePath.startsWith(`${profile.id}/`)) {
      return NextResponse.json({ error: "You cannot open this file." }, { status: 403 });
    }
    const scoreId = filePath.split("/")[1];
    const score = scoreId ? await localGetScore(scoreId) : null;
    if (!score || score.userId !== profile.id) {
      return NextResponse.json({ error: "You cannot open this file." }, { status: 403 });
    }
  }

  try {
    const bytes = await localReadFile(filePath);
    return new NextResponse(new Uint8Array(bytes), {
      headers: { "Content-Type": contentType(filePath) },
    });
  } catch {
    return NextResponse.json({ error: "File not found." }, { status: 404 });
  }
}

function contentType(filePath: string): string {
  if (filePath.endsWith(".pdf")) return "application/pdf";
  if (filePath.endsWith(".mid")) return "audio/midi";
  if (filePath.endsWith(".musicxml") || filePath.endsWith(".xml")) return "application/xml";
  return "application/octet-stream";
}

import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { isErrorResponse, requireProfile } from "@/lib/api-auth";
import { isSupabaseConfigured } from "@/lib/env";
import { localDeletePublishedSong, localOwnsPublishedSong } from "@/lib/data/local-store";
import {
  supabaseDeletePublishedSong,
  supabaseOwnsPublishedSong,
} from "@/lib/data/supabase-store";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await getCurrentProfile();
  const { id } = await context.params;
  if (!profile) {
    return NextResponse.json({ canDelete: false });
  }
  const canDelete = isSupabaseConfigured()
    ? await supabaseOwnsPublishedSong(id, profile.id)
    : await localOwnsPublishedSong(id, profile.id);
  return NextResponse.json({ canDelete });
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }
  const { id } = await context.params;
  try {
    if (isSupabaseConfigured()) {
      await supabaseDeletePublishedSong(id, profile.id);
    } else {
      await localDeletePublishedSong(id, profile.id);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not delete this published score.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

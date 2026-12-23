import { NextResponse } from "next/server";
import { isErrorResponse, requireProfile } from "@/lib/api-auth";
import { isSupabaseConfigured } from "@/lib/env";
import { localCreateScore, localListScores } from "@/lib/data/local-store";
import { supabaseListScores } from "@/lib/data/supabase-store";
import { createServerSupabase } from "@/lib/supabase/server";
import { choirCategories } from "@/config/categories";

export async function GET() {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }
  const scores = isSupabaseConfigured()
    ? await supabaseListScores(profile.id)
    : await localListScores(profile.id);
  return NextResponse.json({ scores }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const profile = await requireProfile();
  if (isErrorResponse(profile)) {
    return profile;
  }

  const form = await request.formData();
  const file = form.get("file");
  const title = String(form.get("title") ?? "").trim();
  const composer = String(form.get("composer") ?? "").trim();
  const arranger = String(form.get("arranger") ?? "").trim();
  const categorySlug = String(form.get("categorySlug") ?? "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a PDF file." }, { status: 400 });
  }
  if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
    return NextResponse.json({ error: "The file must be a PDF." }, { status: 400 });
  }
  if (!title || !composer) {
    return NextResponse.json({ error: "Enter a title and composer." }, { status: 400 });
  }
  if (!choirCategories.some((category) => category.slug === categorySlug)) {
    return NextResponse.json({ error: "Choose a choir category." }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());

  if (!isSupabaseConfigured()) {
    const score = await localCreateScore({
      userId: profile.id,
      title,
      composer,
      arranger: arranger || null,
      categorySlug,
      pdfBytes: bytes,
      filename: file.name,
    });
    return NextResponse.json({ score });
  }

  const supabase = await createServerSupabase();
  const { data: category } = await supabase
    .from("choir_categories")
    .select("id")
    .eq("slug", categorySlug)
    .maybeSingle();
  const scoreId = crypto.randomUUID();
  const path = `${profile.id}/${scoreId}/original.pdf`;
  const { error: uploadError } = await supabase.storage.from("private-scores").upload(path, bytes, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 400 });
  }
  const { data: score, error } = await supabase
    .from("user_scores")
    .insert({
      id: scoreId,
      user_id: profile.id,
      title,
      composer,
      arranger: arranger || null,
      category_id: category?.id ?? null,
      original_pdf_path: path,
      processing_status: "uploaded",
      is_published: false,
    })
    .select("*")
    .single();
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json({ score });
}

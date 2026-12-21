import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";

export async function GET() {
  const profile = await getCurrentProfile();
  return NextResponse.json(
    {
      profile,
      storage: isSupabaseConfigured() ? "supabase" : "local",
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

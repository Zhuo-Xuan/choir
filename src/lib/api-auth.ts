import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import type { AccountProfile } from "@/types/library";

export async function requireProfile(): Promise<AccountProfile | NextResponse> {
  const profile = await getCurrentProfile();
  if (!profile) {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
  return profile;
}

export function isErrorResponse(value: AccountProfile | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

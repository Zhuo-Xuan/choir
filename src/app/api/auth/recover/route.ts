import { NextResponse } from "next/server";
import { recoverAccount } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { username?: string; recoveryCode?: string };
    const profile = await recoverAccount(body.username ?? "", body.recoveryCode ?? "");
    return NextResponse.json({ profile });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not recover the account.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

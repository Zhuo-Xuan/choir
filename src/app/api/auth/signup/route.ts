import { NextResponse } from "next/server";
import { createAccount } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { username?: string };
    const created = await createAccount(body.username ?? "");
    return NextResponse.json(created);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create the account.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

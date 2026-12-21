import { NextResponse } from "next/server";
import { loginWithUsername } from "@/lib/auth";

export async function POST(request: Request) {
  const body = (await request.json()) as { username?: string };
  const username = body.username?.trim() ?? "";
  if (!username) {
    return NextResponse.json({ error: "Enter your username." }, { status: 400 });
  }
  const result = await loginWithUsername(username);
  return NextResponse.json(result);
}

import { NextResponse } from "next/server";
import { usernameAvailable } from "@/lib/auth";
import { validateUsername } from "@/lib/username";

export async function GET(request: Request) {
  const username = new URL(request.url).searchParams.get("username") ?? "";
  const problem = validateUsername(username);
  if (problem) {
    return NextResponse.json({ available: false, error: problem });
  }
  const available = await usernameAvailable(username);
  return NextResponse.json({ available });
}

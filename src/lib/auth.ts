import { cookies } from "next/headers";
import { isSupabaseConfigured } from "@/lib/env";
import { SESSION_COOKIE } from "@/lib/data/paths";
import {
  localCreateAccount,
  localLogin,
  localLogout,
  localProfileBySession,
  localRecover,
  localUsernameAvailable,
} from "@/lib/data/local-store";
import {
  supabaseCreateAccount,
  supabaseCurrentProfile,
  supabaseLogin,
  supabaseRecover,
  supabaseUsernameAvailable,
} from "@/lib/data/supabase-store";
import { validateUsername } from "@/lib/username";
import type { AccountProfile } from "@/types/library";

export async function getSessionToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value;
}

export async function setSessionToken(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function clearSessionToken(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function getCurrentProfile(): Promise<AccountProfile | null> {
  if (isSupabaseConfigured()) {
    return supabaseCurrentProfile();
  }
  return localProfileBySession(await getSessionToken());
}

export async function usernameAvailable(username: string): Promise<boolean> {
  const problem = validateUsername(username);
  if (problem) {
    return false;
  }
  if (isSupabaseConfigured()) {
    return supabaseUsernameAvailable(username);
  }
  return localUsernameAvailable(username);
}

export async function createAccount(username: string): Promise<{
  profile: AccountProfile;
  recoveryCode: string;
}> {
  const problem = validateUsername(username);
  if (problem) {
    throw new Error(problem);
  }
  if (isSupabaseConfigured()) {
    return supabaseCreateAccount(username);
  }
  const created = await localCreateAccount(username);
  await setSessionToken(created.sessionToken);
  return { profile: created.profile, recoveryCode: created.recoveryCode };
}

export async function loginWithUsername(username: string) {
  if (isSupabaseConfigured()) {
    return supabaseLogin(username);
  }
  return localLogin(username, await getSessionToken());
}

export async function recoverAccount(username: string, recoveryCode: string) {
  if (isSupabaseConfigured()) {
    return supabaseRecover(username, recoveryCode);
  }
  const recovered = await localRecover(username, recoveryCode);
  await setSessionToken(recovered.sessionToken);
  return recovered.profile;
}

export async function logoutAccount(): Promise<void> {
  if (isSupabaseConfigured()) {
    const { createServerSupabase } = await import("@/lib/supabase/server");
    const supabase = await createServerSupabase();
    await supabase.auth.signOut();
    return;
  }
  await localLogout(await getSessionToken());
  await clearSessionToken();
}

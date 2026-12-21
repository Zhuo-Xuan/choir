"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Container } from "@/components/Container";
import { useSession } from "@/components/SessionProvider";

export default function ProfilePage() {
  const router = useRouter();
  const { profile, storage, loading, refresh } = useSession();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    await refresh();
    router.push("/login");
  }

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Account</h1>
      {loading ? <p className="mt-4 text-muted">Checking this browser…</p> : null}
      {!loading && profile ? (
        <div className="mt-6 max-w-xl rounded-2xl border border-line bg-card p-5">
          <p className="text-sm font-semibold text-muted">Signed in as</p>
          <p className="mt-1 font-display text-3xl font-semibold">{profile.username}</p>
          <p className="mt-4 text-sm leading-6 text-muted">
            This browser keeps you signed in. Storage mode: {storage === "supabase" ? "Supabase" : "local development store"}.
            Email, password, and Google sign-in can be added later without changing the username.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-5 inline-flex h-11 items-center rounded-xl border border-line px-4 font-semibold"
          >
            Log out
          </button>
        </div>
      ) : null}
      {!loading && !profile ? (
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/signup" className="inline-flex h-11 items-center rounded-xl bg-pine px-4 font-semibold text-white">
            Create an account
          </Link>
          <Link href="/login" className="inline-flex h-11 items-center rounded-xl border border-line px-4 font-semibold">
            Log in
          </Link>
        </div>
      ) : null}
      <section className="mt-8 max-w-2xl text-sm leading-6 text-muted">
        <h2 className="font-display text-2xl font-semibold text-ink">Account limits</h2>
        <p className="mt-2">
          Anonymous or local sessions stay on this browser. Clearing cookies signs you out. The
          recovery code is the way back in on another device. Choir Studio never stores that code
          in plain text.
        </p>
      </section>
    </Container>
  );
}

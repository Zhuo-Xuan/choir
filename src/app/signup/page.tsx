"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Container } from "@/components/Container";
import { fieldClassName } from "@/components/SongSearch";
import { useSession } from "@/components/SessionProvider";

export default function SignupPage() {
  const router = useRouter();
  const { refresh } = useSession();
  const [username, setUsername] = useState("");
  const [availability, setAvailability] = useState<string | null>(null);
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function checkName() {
    const response = await fetch(`/api/auth/username?username=${encodeURIComponent(username)}`);
    const data = (await response.json()) as { available: boolean; error?: string };
    setAvailability(data.error ?? (data.available ? "That username is available." : "That username is taken."));
  }

  async function createAccount() {
    setError(null);
    const response = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
    });
    const data = (await response.json()) as { recoveryCode?: string; error?: string };
    if (!response.ok || !data.recoveryCode) {
      setError(data.error || "Could not create the account.");
      return;
    }
    const profile = await refresh();
    if (!profile) {
      setError("The account was created, but this browser did not stay signed in. Use Log in with the recovery code.");
      setRecoveryCode(data.recoveryCode);
      return;
    }
    setRecoveryCode(data.recoveryCode);
  }

  if (recoveryCode) {
    return (
      <Container className="py-12">
        <h1 className="font-display text-4xl font-semibold tracking-tight">Save your recovery code</h1>
        <p className="mt-4 max-w-xl leading-7 text-muted">
          This code is shown once. Choir Studio stores only a hash. If you open the site on another
          device, you will need this code. A username alone cannot open someone else&apos;s account.
        </p>
        {error ? <p className="mt-4 text-sm text-muted">{error}</p> : null}
        <p className="mt-6 rounded-2xl border border-line bg-card px-4 py-4 font-mono text-2xl tracking-wide">
          {recoveryCode}
        </p>
        <button
          type="button"
          onClick={() => router.push("/")}
          className="mt-6 inline-flex h-12 items-center rounded-xl bg-pine px-4 font-semibold text-white"
        >
          Enter Choir Studio
        </button>
      </Container>
    );
  }

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Create an account</h1>
      <p className="mt-4 max-w-xl leading-7 text-muted">
        Choose a username. No email or password is required. Use 3 to 20 letters, numbers, or
        underscores.
      </p>
      <div className="mt-6 grid max-w-md gap-3">
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          onBlur={() => void checkName()}
          className={fieldClassName}
          placeholder="Username"
        />
        {availability ? <p className="text-sm text-muted">{availability}</p> : null}
        {error ? <p className="text-sm text-muted">{error}</p> : null}
        <button
          type="button"
          onClick={() => void createAccount()}
          className="inline-flex h-12 items-center justify-center rounded-xl bg-pine px-4 font-semibold text-white"
        >
          Create account
        </button>
        <Link href="/login" className="text-sm font-semibold text-pine">
          I already have a username
        </Link>
        <Link href="/" className="text-sm font-semibold text-pine">
          Browse the library first
        </Link>
      </div>
    </Container>
  );
}

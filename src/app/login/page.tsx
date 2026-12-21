"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Container } from "@/components/Container";
import { fieldClassName } from "@/components/SongSearch";
import { useSession } from "@/components/SessionProvider";

export default function LoginPage() {
  const router = useRouter();
  const { refresh } = useSession();
  const [username, setUsername] = useState("");
  const [recoveryCode, setRecoveryCode] = useState("");
  const [needsRecovery, setNeedsRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function login() {
    setError(null);
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username }),
    });
    const data = (await response.json()) as { status?: string; error?: string };
    if (data.status === "ok") {
      const profile = await refresh();
      if (!profile) {
        setError("This browser could not keep you signed in. Try the recovery code.");
        setNeedsRecovery(true);
        return;
      }
      router.push("/");
      return;
    }
    if (data.status === "needs-recovery") {
      setNeedsRecovery(true);
      return;
    }
    setError(data.error || "No account uses that username.");
  }

  async function recover() {
    setError(null);
    const response = await fetch("/api/auth/recover", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, recoveryCode }),
    });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error || "Could not recover the account.");
      return;
    }
    const profile = await refresh();
    if (!profile) {
      setError("The recovery code was accepted, but this browser did not stay signed in.");
      return;
    }
    router.push("/");
  }

  return (
    <Container className="py-12">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Log in</h1>
      <p className="mt-4 max-w-xl leading-7 text-muted">
        Enter your username. If this browser already has your session, you will be recognized. A
        different device must also enter the recovery code.
      </p>
      <div className="mt-6 grid max-w-md gap-3">
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className={fieldClassName}
          placeholder="Username"
        />
        {needsRecovery ? (
          <input
            value={recoveryCode}
            onChange={(event) => setRecoveryCode(event.target.value)}
            className={fieldClassName}
            placeholder="Recovery code"
          />
        ) : null}
        {error ? <p className="text-sm text-muted">{error}</p> : null}
        <button
          type="button"
          onClick={() => void (needsRecovery ? recover() : login())}
          className="inline-flex h-12 items-center justify-center rounded-xl bg-pine px-4 font-semibold text-white"
        >
          {needsRecovery ? "Verify recovery code" : "Log in"}
        </button>
        <Link href="/signup" className="text-sm font-semibold text-pine">
          Create an account
        </Link>
      </div>
    </Container>
  );
}

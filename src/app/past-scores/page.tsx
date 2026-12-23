"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Container } from "@/components/Container";
import { useSession } from "@/components/SessionProvider";
import type { UserScore } from "@/types/library";

export default function PastScoresPage() {
  const { profile, loading } = useSession();
  const [scores, setScores] = useState<UserScore[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const response = await fetch("/api/scores", { cache: "no-store" });
    const data = (await response.json()) as { scores?: UserScore[]; error?: string };
    if (!response.ok) {
      setError(data.error || "Could not load your scores.");
      return;
    }
    setScores(data.scores ?? []);
  }

  useEffect(() => {
    if (!profile) {
      return;
    }
    let cancelled = false;
    void fetch("/api/scores", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { scores?: UserScore[]; error?: string }) => {
        if (cancelled) {
          return;
        }
        if (data.error) {
          setError(data.error);
          return;
        }
        setScores(data.scores ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [profile]);

  async function remove(id: string) {
    if (!window.confirm("Delete this score? This cannot be undone.")) {
      return;
    }
    setError(null);
    const response = await fetch(`/api/scores/${id}`, { method: "DELETE" });
    const data = (await response.json()) as { error?: string };
    if (!response.ok) {
      setError(data.error || "Could not delete this score.");
      return;
    }
    await load();
  }

  return (
    <Container className="py-8 sm:py-12">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Past scores</h1>
      <p className="mt-3 max-w-2xl text-lg leading-8 text-muted">
        These uploads stay private unless you publish one yourself.
      </p>
      {loading ? <p className="mt-6 text-muted">Checking your account…</p> : null}
      {!loading && !profile ? (
        <p className="mt-6">
          <Link href="/login" className="font-semibold text-pine">
            Log in
          </Link>{" "}
          to see scores saved to your account.
        </p>
      ) : null}
      {error ? <p className="mt-6 text-muted">{error}</p> : null}
      {profile && scores.length === 0 ? (
        <p className="mt-6 text-muted">You have not uploaded a score yet.</p>
      ) : null}
      <ul className="mt-6 grid gap-4">
        {scores.map((score) => (
          <li key={score.id} className="rounded-2xl border border-line bg-card p-5">
            <h2 className="font-display text-2xl font-semibold">{score.title}</h2>
            <p className="mt-1 text-sm text-muted">
              {score.composer} · {new Date(score.createdAt).toLocaleDateString()} · {score.processingStatus}
            </p>
            <p className="mt-2 text-sm">
              {score.parts.length > 0
                ? score.parts.map((part) => part.partName).join(", ")
                : "No vocal sections saved yet"}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href={score.processingStatus === "review" ? `/scores/${score.id}/review` : `/scores/${score.id}`}
                className="inline-flex h-10 items-center rounded-xl bg-pine px-3 text-sm font-semibold text-white"
              >
                Open
              </Link>
              <button
                type="button"
                onClick={() => void remove(score.id)}
                className="inline-flex h-10 items-center rounded-xl border border-line px-3 text-sm font-semibold"
              >
                Delete
              </button>
            </div>
          </li>
        ))}
      </ul>
    </Container>
  );
}

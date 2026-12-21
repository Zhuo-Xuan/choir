"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Container } from "@/components/Container";
import { ScorePreview } from "@/components/ScorePreview";
import type { UserScore } from "@/types/library";

export default function PersonalScorePage() {
  const params = useParams<{ id: string }>();
  const [score, setScore] = useState<UserScore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [permission, setPermission] = useState(false);
  const [publishMessage, setPublishMessage] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/scores/${params.id}`)
      .then(async (response) => {
        const data = (await response.json()) as { score?: UserScore; error?: string };
        if (!response.ok || !data.score) {
          throw new Error(data.error || "Score not found.");
        }
        setScore(data.score);
      })
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "Score not found.");
      });
  }, [params.id]);

  async function publish() {
    if (!score) {
      return;
    }
    const response = await fetch(`/api/scores/${score.id}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmed: true, hasPermission: permission }),
    });
    const data = (await response.json()) as { songId?: string; error?: string };
    setPublishMessage(data.error || (data.songId ? "Published to the shared library." : "Published."));
  }

  if (error) {
    return (
      <Container className="py-12">
        <p>{error}</p>
      </Container>
    );
  }
  if (!score) {
    return (
      <Container className="py-12">
        <p className="text-muted">Loading score…</p>
      </Container>
    );
  }

  const preview = score.parts[0]?.musicxmlPath
    ? `/api/files?path=${encodeURIComponent(score.parts[0].musicxmlPath)}`
    : undefined;

  return (
    <Container className="py-8 sm:py-10">
      <Link href="/past-scores" className="text-sm font-semibold text-pine">
        Back to past scores
      </Link>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">{score.title}</h1>
      <p className="mt-2 text-muted">
        {score.composer}
        {score.arranger ? ` · Arr. ${score.arranger}` : ""} · {score.processingStatus}
      </p>
      {score.processingError ? <p className="mt-3 text-sm">{score.processingError}</p> : null}
      <div className="mt-6">
        <ScorePreview title={score.title} musicxmlUrl={preview} />
      </div>
      <ul className="mt-6 grid gap-2">
        {score.parts.map((part) => (
          <li key={part.id}>
            <Link
              href={`/practice/score/${score.id}?part=${encodeURIComponent(part.id)}`}
              className="inline-flex h-11 items-center rounded-xl bg-pine px-4 font-semibold text-white"
            >
              Practice {part.partName}
            </Link>
          </li>
        ))}
      </ul>
      {score.processingStatus === "ready" && !score.isPublished ? (
        <section className="mt-8 max-w-xl rounded-2xl border border-line bg-card p-5">
          <h2 className="font-display text-2xl font-semibold">Publish to the shared library</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Publishing is optional. Uploading a PDF does not give permission to share copyrighted
            sheet music.
          </p>
          <label className="mt-4 flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={permission}
              onChange={(event) => setPermission(event.target.checked)}
              className="mt-1"
            />
            I confirm that I have permission to distribute this sheet music.
          </label>
          <button
            type="button"
            disabled={!permission}
            onClick={() => void publish()}
            className="mt-4 inline-flex h-11 items-center rounded-xl bg-pine px-4 font-semibold text-white disabled:opacity-60"
          >
            Publish score
          </button>
          {publishMessage ? <p className="mt-3 text-sm">{publishMessage}</p> : null}
        </section>
      ) : null}
    </Container>
  );
}

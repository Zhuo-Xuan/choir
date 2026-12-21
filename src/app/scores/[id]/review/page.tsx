"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Container } from "@/components/Container";
import { ScorePreview } from "@/components/ScorePreview";
import { fieldClassName } from "@/components/SongSearch";
import type { UserScore } from "@/types/library";

export default function ReviewScorePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [score, setScore] = useState<UserScore | null>(null);
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch(`/api/scores/${params.id}`)
      .then(async (response) => {
        const data = (await response.json()) as { score?: UserScore; error?: string };
        if (!response.ok || !data.score) {
          throw new Error(data.error || "Score not found.");
        }
        setScore(data.score);
        setNames(Object.fromEntries(data.score.parts.map((part) => [part.id, part.partName])));
      })
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "Score not found.");
      });
  }, [params.id]);

  async function save() {
    const response = await fetch(`/api/scores/${params.id}/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ names }),
    });
    if (!response.ok) {
      const data = (await response.json()) as { error?: string };
      setError(data.error || "Could not save the review.");
      return;
    }
    router.push(`/scores/${params.id}`);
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
        <p className="text-muted">Loading recognition results…</p>
      </Container>
    );
  }

  const preview = score.musicxmlPath
    ? `/api/files?path=${encodeURIComponent(score.musicxmlPath)}`
    : undefined;

  return (
    <Container className="py-8 sm:py-10">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Review {score.title}</h1>
      <p className="mt-3 max-w-2xl leading-7 text-muted">
        Optical recognition can miss notes, lyrics, or part names. Check the score, rename any
        section that was labeled incorrectly, then save. The score stays private.
      </p>
      <div className="mt-6">
        <ScorePreview title={score.title} musicxmlUrl={preview} />
      </div>
      <div className="mt-6 grid max-w-xl gap-3">
        {score.parts.map((part) => (
          <label key={part.id} className="grid gap-1 text-sm font-semibold">
            Detected section
            <input
              value={names[part.id] ?? part.partName}
              onChange={(event) => setNames((current) => ({ ...current, [part.id]: event.target.value }))}
              className={fieldClassName}
            />
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={() => void save()}
        className="mt-6 inline-flex h-12 items-center rounded-xl bg-pine px-4 font-semibold text-white"
      >
        Save reviewed parts
      </button>
    </Container>
  );
}

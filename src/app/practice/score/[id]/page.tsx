"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Container } from "@/components/Container";
import { PracticePlayer } from "@/components/PracticePlayer";
import type { UserScore } from "@/types/library";

export default function PersonalPracticePage() {
  return (
    <Suspense
      fallback={
        <Container className="py-8">
          <p className="text-muted">Loading practice…</p>
        </Container>
      }
    >
      <PersonalPractice />
    </Suspense>
  );
}

function PersonalPractice() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const partId = searchParams.get("part") ?? "";
  const [score, setScore] = useState<UserScore | null>(null);
  const [error, setError] = useState<string | null>(null);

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

  const part = score?.parts.find((item) => item.id === partId) ?? score?.parts[0];

  return (
    <Container className="py-8 sm:py-10">
      <Link href={score ? `/scores/${score.id}` : "/past-scores"} className="text-sm font-semibold text-pine">
        Back to score
      </Link>
      {error ? <p className="mt-4">{error}</p> : null}
      {score && part?.musicxmlPath ? (
        <>
          <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">
            {score.title} · {part.partName}
          </h1>
          <div className="mt-6">
            <PracticePlayer
              title={score.title}
              partName={part.partName}
              musicxmlUrl={`/api/files?path=${encodeURIComponent(part.musicxmlPath)}`}
              userScoreId={score.id}
              vocalPartId={part.id}
            />
          </div>
        </>
      ) : null}
    </Container>
  );
}

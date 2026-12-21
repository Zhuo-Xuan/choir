import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/Container";
import { PracticePlayer } from "@/components/PracticePlayer";
import { getSong } from "@/lib/library";
import { readQueryParam } from "@/lib/read-query";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const song = await getSong(id);
  return { title: song ? `Practice ${song.title}` : "Practice" };
}

export default function PracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ part?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <Container className="py-8 sm:py-10">
          <h1 className="font-display text-4xl font-semibold tracking-tight">Practice</h1>
          <p className="mt-4 text-muted">Loading the part you selected…</p>
        </Container>
      }
    >
      <PracticeDetails params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function PracticeDetails({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ part?: string | string[] }>;
}) {
  const { id } = await params;
  const song = await getSong(id);
  if (!song) {
    notFound();
  }

  const partId = readQueryParam((await searchParams).part);
  const part = song.vocalParts.find((item) => item.id === partId);

  return (
    <Container className="py-8 sm:py-10">
      <Link
        href={`/song/${song.id}`}
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Back to {song.title}
      </Link>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">
        {song.title}
        {part ? ` · ${part.name}` : ""}
      </h1>
      {part?.musicxmlUrl ? (
        <div className="mt-6">
          <PracticePlayer
            title={song.title}
            partName={part.name}
            musicxmlUrl={part.musicxmlUrl}
            songId={song.id}
            vocalPartId={part.id}
          />
        </div>
      ) : (
        <p className="mt-4 max-w-xl text-muted">
          Choose a vocal section on the song page. The practice link includes that section.
        </p>
      )}
    </Container>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/Container";
import { DeletePublishedSong } from "@/components/DeletePublishedSong";
import { PartPicker } from "@/components/PartPicker";
import { ScorePreview } from "@/components/ScorePreview";
import { getCategory, getSong } from "@/lib/library";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const song = await getSong(id);
  if (!song) {
    return { title: "Song" };
  }
  const credit = song.arranger ? `${song.composer}, arranged by ${song.arranger}` : song.composer;
  return {
    title: song.title,
    description: `${song.title} by ${credit}.`,
  };
}

export default function SongPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <Container className="py-8 sm:py-10">
          <p className="text-muted">Loading song…</p>
        </Container>
      }
    >
      <SongContent params={params} />
    </Suspense>
  );
}

async function SongContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const song = await getSong(id);
  if (!song) {
    notFound();
  }

  const category = getCategory(song.categorySlug);
  const previewUrl = song.vocalParts[0]?.musicxmlUrl;

  return (
    <Container className="py-8 sm:py-10">
      <Link
        href={category ? `/choir/${category.slug}` : "/"}
        className="inline-flex items-center gap-2 text-sm font-semibold text-pine"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {category ? category.name : "Home"}
      </Link>

      <header className="mt-4 max-w-3xl">
        {category ? <p className="text-sm font-semibold text-pine">{category.name}</p> : null}
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight">{song.title}</h1>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="font-semibold">Composer</dt>
            <dd className="mt-1 text-muted">{song.composer}</dd>
          </div>
          {song.arranger ? (
            <div>
              <dt className="font-semibold">Arranger</dt>
              <dd className="mt-1 text-muted">{song.arranger}</dd>
            </div>
          ) : null}
        </dl>
        <p className="mt-4 leading-7 text-muted">{song.description}</p>
        {song.source === "published" ? <DeletePublishedSong songId={song.id} /> : null}
      </header>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.8fr)]">
        <ScorePreview title={song.title} musicxmlUrl={previewUrl} />
        <PartPicker songId={song.id} parts={song.vocalParts} />
      </div>
    </Container>
  );
}

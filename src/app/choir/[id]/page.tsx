import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Container } from "@/components/Container";
import { SongLibrary } from "@/components/SongLibrary";
import { categoryNameMap, getCategory, getSongsForCategory } from "@/lib/library";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const category = getCategory(id);
  if (!category) {
    return { title: "Category" };
  }
  return {
    title: category.name,
    description: category.description,
  };
}

export default function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense
      fallback={
        <Container className="py-8 sm:py-10">
          <p className="text-muted">Loading category…</p>
        </Container>
      }
    >
      <CategoryContent params={params} />
    </Suspense>
  );
}

async function CategoryContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const category = getCategory(id);
  if (!category) {
    notFound();
  }

  const songs = await getSongsForCategory(category.slug);

  return (
    <Container className="py-8 sm:py-10">
      <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-pine">
        <ArrowLeft className="size-4" aria-hidden="true" />
        Home
      </Link>
      <h1 className="mt-4 font-display text-4xl font-semibold tracking-tight">{category.name}</h1>
      <p className="mt-3 max-w-2xl text-lg leading-8 text-muted">{category.description}</p>
      <div className="mt-8">
        <SongLibrary songs={songs} categoryNames={categoryNameMap()} />
      </div>
    </Container>
  );
}

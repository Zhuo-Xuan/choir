import Link from "next/link";
import { Suspense } from "react";
import { Clock3, Music2, Upload } from "lucide-react";
import { Container } from "@/components/Container";
import { HomeCategories } from "@/components/HomeCategories";
import { RecentPractice } from "@/components/RecentPractice";
import { SongSearch } from "@/components/SongSearch";
import { getCategoriesWithCounts } from "@/lib/library";

export const metadata = {
  title: { absolute: "Choir Studio" },
};

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <Container className="py-12">
          <p className="text-muted">Loading Choir Studio…</p>
        </Container>
      }
    >
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const categories = await getCategoriesWithCounts();

  return (
    <>
      <section className="border-b border-line bg-[radial-gradient(ellipse_at_top_right,_#f3e6c8,_transparent_55%),radial-gradient(ellipse_at_bottom_left,_#e5f0ea,_transparent_45%)]">
        <Container className="py-12 sm:py-16">
          <div className="flex items-center gap-3">
            <span className="grid size-12 place-items-center rounded-2xl bg-pine text-white">
              <Music2 className="size-6" aria-hidden="true" />
            </span>
            <p className="font-display text-2xl font-semibold tracking-tight">Choir Studio</p>
          </div>
          <h1 className="mt-6 max-w-3xl font-display text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Find your music. Practice your part. Improve your singing.
          </h1>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">
            Browse the shared library, choose your vocal section, and practice that part with piano
            playback.
          </p>
          <div className="mt-8 max-w-2xl">
            <SongSearch />
          </div>
        </Container>
      </section>

      <Container className="py-12">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight">Choir categories</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            These names are placeholders. Change the name, description, and order in{" "}
            <code className="rounded bg-card px-1.5 py-0.5 font-mono text-ink">
              src/config/categories.ts
            </code>
            .
          </p>
        </div>
        <div className="mt-6">
          <HomeCategories categories={categories} />
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-card p-5">
            <div className="flex items-center gap-2">
              <Clock3 className="size-5 text-pine" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold tracking-tight">
                Recently practiced
              </h2>
            </div>
            <RecentPractice />
          </section>

          <section className="rounded-2xl border border-line bg-card p-5">
            <div className="flex items-center gap-2">
              <Upload className="size-5 text-pine" aria-hidden="true" />
              <h2 className="font-display text-2xl font-semibold tracking-tight">Upload a score</h2>
            </div>
            <p className="mt-3 text-sm leading-6 text-muted">
              Add your own PDF, keep it private, and review the recognized parts before anyone else
              can see it.
            </p>
            <Link
              href="/upload"
              className="mt-5 inline-flex h-11 items-center justify-center rounded-xl bg-pine px-4 text-sm font-semibold text-white hover:bg-pine-deep"
            >
              Open upload
            </Link>
          </section>
        </div>
      </Container>
    </>
  );
}

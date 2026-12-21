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
          <p className="mt-3 max-w-3xl font-display text-4xl font-semibold tracking-tight text-balance sm:text-3xl">
            Created by Choir member Miranda Yu
          </p>
          <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">
            Browse the shared library, choose your vocal section, and practice that part with piano
            playback.
            <br />
            Something the developer want to say: I know that some of us who join choir may not really pursue music in the future, but at least most of us want to improve at some aspect. So I developed this tool to help you do sectionals during free time.
            <br />
            Most likely only few would practice but that's enough. I just want to see this project is at least contributing a little bit to this choir. And after all, no matter how this big group goes, please keep in mind how music have impacted you.
            <br />
            OK I know I'm writing too much but I bet no one will really look at it at all lol
            <br />
            I promist this is the last line. Who knows. FYI the developer is a real person not merely artificial intellegence.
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
            please find your corresponding songs and sections. If you encounter any issues or would like me to put new songs, please email luanbusangSAIGAO@gmail.com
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

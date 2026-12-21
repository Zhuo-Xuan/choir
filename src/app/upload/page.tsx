"use client";

import Link from "next/link";
import { Container } from "@/components/Container";
import { ScoreUploader } from "@/components/ScoreUploader";
import { useSession } from "@/components/SessionProvider";

export default function UploadPage() {
  const { profile, loading } = useSession();

  return (
    <Container className="py-8 sm:py-12">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Upload a score</h1>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">
        Upload a PDF, wait for recognition, then review the vocal parts. Nothing is published
        automatically.
      </p>
      {loading ? <p className="mt-6 text-muted">Checking your account…</p> : null}
      {!loading && !profile ? (
        <p className="mt-6">
          <Link href="/login" className="font-semibold text-pine">
            Log in
          </Link>{" "}
          or{" "}
          <Link href="/signup" className="font-semibold text-pine">
            create an account
          </Link>{" "}
          before uploading.
        </p>
      ) : null}
      {!loading && profile ? (
        <div className="mt-8">
          <ScoreUploader />
        </div>
      ) : null}
    </Container>
  );
}

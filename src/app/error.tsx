"use client";

import { Container } from "@/components/Container";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Container className="py-16">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Something went wrong</h1>
      <p className="mt-4 max-w-xl leading-7 text-muted">
        The page could not be shown. Use the message below to see what failed, then try again.
      </p>
      <p className="mt-4 max-w-xl rounded-xl border border-line bg-card px-4 py-3 font-mono text-sm">
        {error.message}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-pine px-4 text-sm font-semibold text-white hover:bg-pine-deep"
      >
        Try again
      </button>
    </Container>
  );
}

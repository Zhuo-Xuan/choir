import Link from "next/link";
import { Container } from "@/components/Container";

export default function NotFound() {
  return (
    <Container className="py-16">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Page not found</h1>
      <p className="mt-4 max-w-xl leading-7 text-muted">
        That address is not a category or song in this version of Choir Studio.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-pine px-4 text-sm font-semibold text-white hover:bg-pine-deep"
      >
        Back to home
      </Link>
    </Container>
  );
}

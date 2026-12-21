import { Container } from "@/components/Container";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <Container className="flex flex-col gap-1 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <p className="font-semibold text-ink">Choir Studio</p>
        <p>Find your music. Practice your part. Improve your singing.</p>
      </Container>
    </footer>
  );
}

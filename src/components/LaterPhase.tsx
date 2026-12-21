import { Container } from "@/components/Container";

export function LaterPhase({
  eyebrow,
  title,
  summary,
  details,
}: {
  eyebrow: string;
  title: string;
  summary: string;
  details: string[];
}) {
  return (
    <Container className="py-8 sm:py-12">
      <p className="text-sm font-semibold tracking-wide text-pine uppercase">{eyebrow}</p>
      <h1 className="mt-2 max-w-2xl font-display text-4xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-muted">{summary}</p>
      <ul className="mt-6 max-w-2xl list-disc space-y-2 pl-5 leading-7">
        {details.map((detail) => (
          <li key={detail}>{detail}</li>
        ))}
      </ul>
    </Container>
  );
}

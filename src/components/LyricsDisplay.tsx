export function LyricsDisplay({
  lyric,
  nextLyric,
}: {
  lyric: string | null;
  nextLyric: string | null;
}) {
  return (
    <div className="rounded-2xl border border-line bg-card px-4 py-3">
      <p className="text-sm font-semibold text-muted">Lyric</p>
      <p className="mt-1 font-display text-2xl font-semibold tracking-tight">
        {lyric || "No lyric on this note"}
      </p>
      {nextLyric ? <p className="mt-1 text-sm text-muted">Next: {nextLyric}</p> : null}
    </div>
  );
}

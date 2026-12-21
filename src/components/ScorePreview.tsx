"use client";

import { useEffect, useRef, useState } from "react";

export function ScorePreview({
  title,
  musicxmlUrl,
}: {
  title: string;
  musicxmlUrl?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(musicxmlUrl));

  useEffect(() => {
    if (!musicxmlUrl || !containerRef.current) {
      return;
    }
    let cancelled = false;
    const container = containerRef.current;
    container.innerHTML = "";

    async function renderScore() {
      try {
        const { OpenSheetMusicDisplay } = await import("opensheetmusicdisplay");
        if (!musicxmlUrl) {
          return;
        }
        const response = await fetch(musicxmlUrl);
        if (!response.ok) {
          throw new Error("The sheet music file could not be loaded.");
        }
        const xml = await response.text();
        if (cancelled || !containerRef.current) {
          return;
        }
        const osmd = new OpenSheetMusicDisplay(containerRef.current, {
          autoResize: true,
          drawingParameters: "compacttight",
        });
        await osmd.load(xml);
        osmd.render();
        setError(null);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not draw the score.");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void renderScore();
    return () => {
      cancelled = true;
    };
  }, [musicxmlUrl]);

  if (!musicxmlUrl) {
    return (
      <figure className="rounded-2xl border border-line bg-card px-4 py-8 text-sm leading-6 text-muted">
        No processed sheet music is available for {title} yet.
      </figure>
    );
  }

  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-card">
      {loading ? <p className="px-4 py-3 text-sm text-muted">Drawing the sheet music…</p> : null}
      {error ? <p className="px-4 py-3 text-sm text-muted">{error}</p> : null}
      <div ref={containerRef} className="min-h-48 overflow-x-auto bg-white px-2 py-3" />
      <figcaption className="border-t border-line px-4 py-3 text-sm leading-6 text-muted">
        Sheet music for {title}. Optical recognition can make mistakes, so compare this with the
        original PDF when you review an upload.
      </figcaption>
    </figure>
  );
}

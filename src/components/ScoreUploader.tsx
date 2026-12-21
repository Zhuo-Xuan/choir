"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fieldClassName } from "@/components/SongSearch";
import { choirCategories } from "@/config/categories";
import type { UserScore } from "@/types/library";

type Stage = "idle" | "uploading" | "recognizing" | "saving" | "done";

const STAGES: Array<{ id: Stage; label: string }> = [
  { id: "uploading", label: "Upload the PDF" },
  { id: "recognizing", label: "Recognize the notes" },
  { id: "saving", label: "Extract the vocal parts" },
  { id: "done", label: "Open the review page" },
];

export function ScoreUploader() {
  const router = useRouter();
  const [stage, setStage] = useState<Stage>("idle");
  const [uploadPercent, setUploadPercent] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const busy = stage !== "idle";

  useEffect(() => {
    if (!busy) {
      return;
    }
    const started = Date.now();
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000));
    }, 500);
    return () => window.clearInterval(timer);
  }, [busy]);

  async function onSubmit(formData: FormData) {
    setError(null);
    setElapsed(0);
    setUploadPercent(0);
    setStage("uploading");

    try {
      const uploaded = await uploadScore(formData, setUploadPercent);
      setUploadPercent(100);
      setStage("recognizing");

      const processRequest = fetch(`/api/scores/${uploaded.id}/process`, { method: "POST" });
      const finished = await waitForRecognition(uploaded.id, processRequest);
      if (finished.processingStatus === "failed") {
        throw new Error(finished.processingError || "Processing failed.");
      }

      setStage("saving");
      setStage("done");
      router.push(`/scores/${uploaded.id}/review`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Upload failed.");
      setStage("idle");
    }
  }

  const barPercent = progressPercent(stage, uploadPercent, elapsed);

  return (
    <form action={onSubmit} className="grid max-w-xl gap-4">
      <label className="grid gap-1 text-sm font-semibold">
        PDF file
        <input
          required
          name="file"
          type="file"
          accept="application/pdf"
          disabled={busy}
          className={fieldClassName}
        />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Song title
        <input required name="title" disabled={busy} className={fieldClassName} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Composer
        <input required name="composer" disabled={busy} className={fieldClassName} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Arranger
        <input name="arranger" disabled={busy} className={fieldClassName} />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Choir category
        <select required name="categorySlug" disabled={busy} className={fieldClassName} defaultValue="">
          <option value="" disabled>
            Choose a category
          </option>
          {choirCategories.map((category) => (
            <option key={category.slug} value={category.slug}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-12 items-center justify-center rounded-xl bg-pine px-4 font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Working…" : "Upload and recognize"}
      </button>

      {busy ? (
        <section className="rounded-2xl border border-line bg-card p-4" aria-live="polite">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-semibold">{stageLabel(stage)}</p>
            <p className="text-sm text-muted">{formatElapsed(elapsed)}</p>
          </div>
          <div
            className="mt-3 h-3 overflow-hidden rounded-full bg-line"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={barPercent}
            aria-label="Upload and recognition progress"
          >
            <div
              className={`h-full bg-pine transition-[width] duration-300 ${
                stage === "recognizing" ? "animate-pulse" : ""
              }`}
              style={{ width: `${barPercent}%` }}
            />
          </div>
          <ol className="mt-4 grid gap-2 text-sm">
            {STAGES.map((item) => {
              const state = stageState(stage, item.id);
              return (
                <li key={item.id} className={state === "todo" ? "text-muted" : "font-semibold"}>
                  {state === "done" ? "Done: " : state === "current" ? "Now: " : ""}
                  {item.label}
                </li>
              );
            })}
          </ol>
          {stage === "recognizing" ? (
            <p className="mt-3 text-sm leading-6 text-muted">
              Recognition can take a few minutes for a long or scanned score. Keep this page open.
            </p>
          ) : null}
        </section>
      ) : null}

      {error ? <p className="text-sm text-muted">{error}</p> : null}
      <p className="text-sm leading-6 text-muted">
        The score stays private. Uploading does not publish it to the shared library.
      </p>
    </form>
  );
}

function uploadScore(
  formData: FormData,
  onProgress: (percent: number) => void,
): Promise<{ id: string }> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", "/api/scores");
    request.responseType = "json";
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    request.onload = () => {
      const payload = request.response as { score?: { id: string }; error?: string } | null;
      if (request.status >= 200 && request.status < 300 && payload?.score) {
        resolve(payload.score);
        return;
      }
      reject(new Error(payload?.error || "Upload failed."));
    };
    request.onerror = () => reject(new Error("Upload failed."));
    request.send(formData);
  });
}

async function waitForRecognition(
  scoreId: string,
  processRequest: Promise<Response>,
): Promise<UserScore> {
  const processResult = processRequest.then(async (response) => {
    const payload = (await response.json()) as { score?: UserScore; error?: string };
    if (!response.ok) {
      throw new Error(payload.error || "Processing failed.");
    }
    return payload.score ?? null;
  });

  while (true) {
    const winner = await Promise.race([
      processResult.then((score) => ({ kind: "process" as const, score })),
      delay(1000).then(() => ({ kind: "poll" as const })),
    ]);

    if (winner.kind === "process") {
      if (winner.score) {
        return winner.score;
      }
      const latest = await readScore(scoreId);
      return latest;
    }

    const latest = await readScore(scoreId);
    if (latest.processingStatus === "review" || latest.processingStatus === "ready") {
      return latest;
    }
    if (latest.processingStatus === "failed") {
      return latest;
    }
  }
}

async function readScore(scoreId: string): Promise<UserScore> {
  const response = await fetch(`/api/scores/${scoreId}`);
  const payload = (await response.json()) as { score?: UserScore; error?: string };
  if (!response.ok || !payload.score) {
    throw new Error(payload.error || "Could not read processing status.");
  }
  return payload.score;
}

function progressPercent(stage: Stage, uploadPercent: number, elapsed: number): number {
  if (stage === "uploading") {
    return Math.max(4, Math.round(uploadPercent * 0.25));
  }
  if (stage === "recognizing") {
    return Math.min(88, 30 + Math.floor(elapsed / 2));
  }
  if (stage === "saving" || stage === "done") {
    return 100;
  }
  return 0;
}

function stageLabel(stage: Stage): string {
  if (stage === "uploading") return "Uploading the PDF";
  if (stage === "recognizing") return "Recognizing notes and extracting parts";
  if (stage === "saving") return "Saving the recognized score";
  if (stage === "done") return "Opening the review page";
  return "";
}

function stageState(current: Stage, item: Stage): "done" | "current" | "todo" {
  const order: Stage[] = ["uploading", "recognizing", "saving", "done"];
  const currentIndex = order.indexOf(current);
  const itemIndex = order.indexOf(item);
  if (itemIndex < currentIndex) return "done";
  if (itemIndex === currentIndex) return "current";
  return "todo";
}

function formatElapsed(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

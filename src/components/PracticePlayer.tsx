"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LyricsDisplay } from "@/components/LyricsDisplay";
import { MeasureSelector } from "@/components/MeasureSelector";
import { PianoPlayer } from "@/components/PianoPlayer";
import { PitchVisualizer } from "@/components/PitchVisualizer";
import { ScorePreview } from "@/components/ScorePreview";
import { PianoEngine } from "@/lib/audio-engine";
import { comparePitch, PitchDetector, type PitchFeedback } from "@/lib/pitch-detector";
import {
  expectedNoteAt,
  measureAt,
  midiToNoteName,
  parseMusicXml,
  type ParsedScore,
} from "@/lib/score-parser";

type Mode = "piano" | "evaluation";

export function PracticePlayer({
  title,
  partName,
  musicxmlUrl,
  songId,
  userScoreId,
  vocalPartId,
}: {
  title: string;
  partName: string;
  musicxmlUrl: string;
  songId?: string;
  userScoreId?: string;
  vocalPartId: string;
}) {
  const engineRef = useRef<PianoEngine | null>(null);
  const detectorRef = useRef<PitchDetector | null>(null);
  const startedAtRef = useRef<number>(0);
  const [score, setScore] = useState<ParsedScore | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [time, setTime] = useState(0);
  const [mode, setMode] = useState<Mode>("piano");
  const [micError, setMicError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<PitchFeedback>("none");
  const [detectedName, setDetectedName] = useState<string | null>(null);
  const [sung, setSung] = useState<Array<{ time: number; midi: number }>>([]);
  const visitRef = useRef({
    songId,
    userScoreId,
    vocalPartId,
    title,
    partName,
    speed,
    mode,
  });
  visitRef.current = { songId, userScoreId, vocalPartId, title, partName, speed, mode };

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const response = await fetch(musicxmlUrl);
        if (!response.ok) {
          throw new Error("The vocal part file could not be loaded.");
        }
        const xml = await response.text();
        const parsed = parseMusicXml(xml);
        if (cancelled) {
          return;
        }
        const engine = new PianoEngine();
        await engine.load(parsed);
        engine.onTick((nextTime, isPlaying) => {
          setTime(nextTime);
          setPlaying(isPlaying);
        });
        engineRef.current = engine;
        startedAtRef.current = Date.now();
        setScore(parsed);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Could not load this part.");
      }
    }
    void load();
    return () => {
      cancelled = true;
      engineRef.current?.dispose();
      detectorRef.current?.stop();
    };
  }, [musicxmlUrl]);

  useEffect(() => {
    if (mode !== "evaluation") {
      detectorRef.current?.stop();
      detectorRef.current = null;
      return;
    }
    const detector = new PitchDetector();
    detectorRef.current = detector;
    let frame = 0;
    let active = true;
    detector
      .start()
      .then(() => {
        setMicError(null);
        const loop = () => {
          if (!active || !score) {
            return;
          }
          const reading = detector.read();
          const expected = expectedNoteAt(score, engineRef.current?.currentTime() ?? 0);
          const nextFeedback = comparePitch(reading.midi, expected?.midi ?? null, reading.reliable);
          setFeedback(nextFeedback);
          setDetectedName(reading.midi !== null && reading.reliable ? midiToNoteName(reading.midi) : null);
          if (reading.midi !== null && reading.reliable) {
            setSung((points) => [
              ...points.slice(-400),
              { time: engineRef.current?.currentTime() ?? 0, midi: reading.midi as number },
            ]);
          }
          frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
      })
      .catch(() => {
        setMicError("Microphone access is needed for singing evaluation. Piano mode still works.");
      });
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      detector.stop();
    };
  }, [mode, score]);

  useEffect(() => {
    startedAtRef.current = Date.now();
    return () => {
      const startedAt = startedAtRef.current;
      startedAtRef.current = 0;
      const duration = startedAt === 0 ? 0 : Math.round((Date.now() - startedAt) / 1000);
      if (duration < 3) {
        return;
      }
      const visit = visitRef.current;
      void fetch("/api/practice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          songId: visit.songId ?? null,
          userScoreId: visit.userScoreId ?? null,
          vocalPartId: visit.vocalPartId,
          songTitle: visit.title,
          partName: visit.partName,
          practiceDuration: duration,
          playbackSpeed: visit.speed,
          evaluationEnabled: visit.mode === "evaluation",
        }),
      });
    };
  }, [songId, userScoreId, vocalPartId]);

  const currentNote = score ? expectedNoteAt(score, time) : null;
  const nextLyric = useMemo(() => {
    if (!score || !currentNote) {
      return null;
    }
    const index = score.notes.indexOf(currentNote);
    return score.notes.slice(index + 1).find((note) => note.lyric)?.lyric ?? null;
  }, [currentNote, score]);

  if (error) {
    return <p className="rounded-2xl border border-line bg-card px-4 py-6 text-muted">{error}</p>;
  }
  if (!score) {
    return <p className="text-muted">Loading the vocal part…</p>;
  }

  const measure = measureAt(score, time);

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode("piano")}
          className={`h-11 rounded-xl px-4 font-semibold ${mode === "piano" ? "bg-pine text-white" : "border border-line bg-card"}`}
        >
          Piano Mode
        </button>
        <button
          type="button"
          onClick={() => setMode("evaluation")}
          className={`h-11 rounded-xl px-4 font-semibold ${mode === "evaluation" ? "bg-pine text-white" : "border border-line bg-card"}`}
        >
          Singing Evaluation Mode
        </button>
      </div>

      <ScorePreview title={`${title} · ${partName}`} musicxmlUrl={musicxmlUrl} />

      <PianoPlayer
        playing={playing}
        speed={speed}
        progress={score.duration === 0 ? 0 : time / score.duration}
        onPlay={() => void engineRef.current?.play()}
        onPause={() => engineRef.current?.pause()}
        onRestart={() => engineRef.current?.restart()}
        onSpeed={(next) => {
          setSpeed(next);
          engineRef.current?.setSpeed(next);
        }}
      />

      <div className="grid gap-4 md:grid-cols-[12rem_minmax(0,1fr)]">
        <MeasureSelector
          measures={score.measures.map((item) => item.number)}
          current={measure}
          onJump={(next) => engineRef.current?.seekMeasure(next)}
        />
        <LyricsDisplay lyric={currentNote?.lyric ?? null} nextLyric={nextLyric} />
      </div>

      <section>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold tracking-tight">Pitch</h2>
          <p className="text-sm font-semibold">Measure {measure}</p>
        </div>
        <PitchVisualizer
          score={score}
          currentTime={time}
          sung={sung}
          evaluationEnabled={mode === "evaluation" && !micError}
        />
        {mode === "evaluation" ? (
          <p className="mt-3 rounded-xl bg-gold px-4 py-3 text-sm leading-6">
            {micError
              ? micError
              : feedbackLabel(feedback, detectedName, currentNote?.midi ?? null)}
          </p>
        ) : (
          <p className="mt-3 text-sm text-muted">
            Piano mode plays this part without using the microphone.
          </p>
        )}
      </section>
    </div>
  );
}

function feedbackLabel(feedback: PitchFeedback, detected: string | null, expected: number | null) {
  const expectedName = expected !== null ? midiToNoteName(expected) : "a rest";
  if (feedback === "correct") return `Correct pitch. You sang ${detected}.`;
  if (feedback === "high") return `Too high. Expected ${expectedName}, heard ${detected}.`;
  if (feedback === "low") return `Too low. Expected ${expectedName}, heard ${detected}.`;
  if (feedback === "unreliable") return "The pitch is unclear. Sing a steady note closer to the microphone.";
  return "No singing detected.";
}

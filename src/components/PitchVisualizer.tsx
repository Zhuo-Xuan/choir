"use client";

import { useEffect, useRef } from "react";
import type { ParsedScore } from "@/lib/score-parser";
import { midiToNoteName } from "@/lib/score-parser";

type SungPoint = { time: number; midi: number };

export function PitchVisualizer({
  score,
  currentTime,
  sung,
  evaluationEnabled,
}: {
  score: ParsedScore;
  currentTime: number;
  sung: SungPoint[];
  evaluationEnabled: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      return;
    }

    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    context.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#fffdf8";
    context.fillRect(0, 0, width, height);

    const sungMidis = sung.map((point) => point.midi);
    const expected = score.notes.filter((note) => note.midi !== null).map((note) => note.midi as number);
    const all = [...expected, ...sungMidis, 60];
    const minMidi = Math.min(...all) - 2;
    const maxMidi = Math.max(...all) + 2;
    const windowSeconds = 8;
    const start = Math.max(0, currentTime - 2);
    const end = start + windowSeconds;

    const xFor = (time: number) => ((time - start) / (end - start)) * width;
    const yFor = (midi: number) => height - ((midi - minMidi) / (maxMidi - minMidi)) * height;

    context.strokeStyle = "#e3d9c8";
    context.lineWidth = 1;
    for (let midi = Math.ceil(minMidi); midi <= maxMidi; midi += 1) {
      const y = yFor(midi);
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(width, y);
      context.stroke();
      if (midi % 12 === 0) {
        context.fillStyle = "#3f3a33";
        context.font = "11px sans-serif";
        context.fillText(midiToNoteName(midi), 6, y - 3);
      }
    }

    for (const measure of score.measures) {
      if (measure.start < start || measure.start > end) {
        continue;
      }
      const x = xFor(measure.start);
      context.strokeStyle = "#cbbda6";
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, height);
      context.stroke();
      context.fillStyle = "#3f3a33";
      context.fillText(`m${measure.number}`, x + 4, 14);
    }

    for (const note of score.notes) {
      if (note.isRest || note.midi === null || note.start + note.duration < start || note.start > end) {
        continue;
      }
      const x = xFor(note.start);
      const w = Math.max(4, xFor(note.start + note.duration) - x);
      const y = yFor(note.midi);
      context.fillStyle = "#1e4d3a";
      context.fillRect(x, y - 5, w, 10);
      if (note.lyric) {
        context.fillStyle = "#1c1915";
        context.font = "12px sans-serif";
        context.fillText(note.lyric, x, y + 20);
      }
    }

    if (evaluationEnabled) {
      context.strokeStyle = "#b45309";
      context.lineWidth = 2;
      context.beginPath();
      let started = false;
      for (const point of sung) {
        if (point.time < start || point.time > end) {
          continue;
        }
        const x = xFor(point.time);
        const y = yFor(point.midi);
        if (!started) {
          context.moveTo(x, y);
          started = true;
        } else {
          context.lineTo(x, y);
        }
      }
      context.stroke();
    }

    const playheadX = xFor(currentTime);
    context.strokeStyle = "#9f1239";
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(playheadX, 0);
    context.lineTo(playheadX, height);
    context.stroke();
  }, [currentTime, evaluationEnabled, score, sung]);

  return (
    <canvas
      ref={canvasRef}
      className="h-56 w-full rounded-2xl border border-line bg-card"
      aria-label="Pitch visualization"
    />
  );
}

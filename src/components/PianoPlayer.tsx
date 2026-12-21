"use client";

import { Pause, Play, RotateCcw } from "lucide-react";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5];

export function PianoPlayer({
  playing,
  speed,
  progress,
  onPlay,
  onPause,
  onRestart,
  onSpeed,
}: {
  playing: boolean;
  speed: number;
  progress: number;
  onPlay: () => void;
  onPause: () => void;
  onRestart: () => void;
  onSpeed: (speed: number) => void;
}) {
  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        {playing ? (
          <button
            type="button"
            onClick={onPause}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine px-4 font-semibold text-white"
          >
            <Pause className="size-4" aria-hidden="true" />
            Pause
          </button>
        ) : (
          <button
            type="button"
            onClick={onPlay}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-pine px-4 font-semibold text-white"
          >
            <Play className="size-4" aria-hidden="true" />
            Play
          </button>
        )}
        <button
          type="button"
          onClick={onRestart}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-line px-4 font-semibold"
        >
          <RotateCcw className="size-4" aria-hidden="true" />
          Restart
        </button>
        <label className="ml-auto grid gap-1 text-sm font-semibold">
          Speed
          <select
            value={speed}
            onChange={(event) => onSpeed(Number(event.target.value))}
            className="h-11 rounded-xl border border-line bg-paper px-3 font-normal"
          >
            {SPEEDS.map((value) => (
              <option key={value} value={value}>
                {Math.round(value * 100)}%
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-line">
        <div className="h-full bg-pine" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>
    </div>
  );
}

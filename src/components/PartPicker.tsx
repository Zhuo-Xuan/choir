"use client";

import Link from "next/link";
import { useState } from "react";
import type { VocalPart } from "@/types/library";

export function PartPicker({ songId, parts }: { songId: string; parts: VocalPart[] }) {
  const [selectedId, setSelectedId] = useState(parts.length === 1 ? parts[0].id : "");
  const selected = parts.find((part) => part.id === selectedId);

  return (
    <div className="rounded-2xl border border-line bg-card p-5">
      <fieldset>
        <legend className="font-display text-xl font-semibold tracking-tight">
          Available vocal sections
        </legend>
        <p className="mt-2 text-sm leading-6 text-muted">
          Only sections that exist for this song are listed. Choose the part you want to practice.
        </p>
        <div className="mt-4 grid gap-2">
          {parts.map((part) => {
            const checked = part.id === selectedId;
            return (
              <label
                key={part.id}
                className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 ${
                  checked ? "border-pine bg-foam" : "border-line bg-paper"
                }`}
              >
                <input
                  type="radio"
                  name="vocal-part"
                  value={part.id}
                  checked={checked}
                  onChange={() => setSelectedId(part.id)}
                  className="size-4 accent-pine"
                />
                <span className="font-semibold">{part.name}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {selected ? (
        <Link
          href={`/practice/${songId}?part=${encodeURIComponent(selected.id)}`}
          className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-xl bg-pine px-4 font-semibold text-white hover:bg-pine-deep"
        >
          Practice {selected.name}
        </Link>
      ) : (
        <p className="mt-5 rounded-xl bg-paper px-3 py-3 text-sm text-muted">
          Select a vocal section to continue.
        </p>
      )}
    </div>
  );
}

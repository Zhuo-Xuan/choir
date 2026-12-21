export type ScoreNote = {
  midi: number | null;
  start: number;
  duration: number;
  lyric: string | null;
  measure: number;
  isRest: boolean;
};

export type ScoreMeasure = {
  number: number;
  start: number;
  end: number;
};

export type ParsedScore = {
  notes: ScoreNote[];
  measures: ScoreMeasure[];
  duration: number;
  tempo: number;
  partName: string;
};

const STEP_TO_SEMITONE: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

function textOf(element: Element | null, selector: string): string | null {
  const node = element?.querySelector(selector);
  return node?.textContent?.trim() || null;
}

function pitchToMidi(pitch: Element): number | null {
  const step = textOf(pitch, "step");
  const octave = Number(textOf(pitch, "octave"));
  if (!step || Number.isNaN(octave)) {
    return null;
  }
  const alter = Number(textOf(pitch, "alter") ?? "0");
  return (octave + 1) * 12 + (STEP_TO_SEMITONE[step] ?? 0) + alter;
}

export function parseMusicXml(xml: string): ParsedScore {
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.querySelector("parsererror")) {
    throw new Error("The MusicXML file could not be read.");
  }

  const part = document.querySelector("part");
  if (!part) {
    throw new Error("The MusicXML file has no part to practice.");
  }

  const partName =
    document.querySelector("score-part part-name")?.textContent?.trim() || "Vocal part";

  let divisions = 1;
  let tempo = 88;
  let cursor = 0;
  const notes: ScoreNote[] = [];
  const measures: ScoreMeasure[] = [];

  for (const measure of Array.from(part.querySelectorAll(":scope > measure"))) {
    const parsedNumber = Number(measure.getAttribute("number") || measures.length + 1);
    const number = Number.isFinite(parsedNumber) ? parsedNumber : measures.length + 1;
    const previous = measures.at(-1);
    const continuesPrevious = previous?.number === number;
    const measureStart = continuesPrevious && previous ? previous.start : cursor;
    const divisionsText = textOf(measure, "attributes divisions");
    if (divisionsText) {
      divisions = Number(divisionsText) || divisions;
    }
    const soundTempo = measure.querySelector("sound")?.getAttribute("tempo");
    const metronome = textOf(measure, "metronome per-minute");
    if (soundTempo) {
      tempo = Number(soundTempo) || tempo;
    } else if (metronome) {
      tempo = Number(metronome) || tempo;
    }

    const secondsPerQuarter = 60 / tempo;

    for (const child of Array.from(measure.children)) {
      if (child.tagName === "backup") {
        const duration = Number(textOf(child, "duration") ?? "0");
        cursor -= (duration / divisions) * secondsPerQuarter;
        continue;
      }
      if (child.tagName === "forward") {
        const duration = Number(textOf(child, "duration") ?? "0");
        cursor += (duration / divisions) * secondsPerQuarter;
        continue;
      }
      if (child.tagName !== "note") {
        continue;
      }

      const durationDivisions = Number(textOf(child, "duration") ?? "0");
      const durationSeconds = (durationDivisions / divisions) * secondsPerQuarter;
      const isChord = Boolean(child.querySelector("chord"));
      const isRest = Boolean(child.querySelector("rest"));
      const pitch = child.querySelector("pitch");
      const lyric = textOf(child, "lyric text");
      const start = isChord ? Math.max(measureStart, cursor - durationSeconds) : cursor;

      notes.push({
        midi: pitch ? pitchToMidi(pitch) : null,
        start,
        duration: durationSeconds,
        lyric,
        measure: number,
        isRest,
      });

      if (!isChord) {
        cursor += durationSeconds;
      }
    }

    if (continuesPrevious && previous) {
      previous.end = cursor;
    } else {
      measures.push({
        number,
        start: measureStart,
        end: cursor,
      });
    }
  }

  return {
    notes,
    measures,
    duration: cursor,
    tempo,
    partName,
  };
}

export function midiToNoteName(midi: number): string {
  const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const rounded = Math.round(midi);
  const name = names[((rounded % 12) + 12) % 12];
  const octave = Math.floor(rounded / 12) - 1;
  return `${name}${octave}`;
}

export function frequencyToMidi(frequency: number): number {
  return 69 + 12 * Math.log2(frequency / 440);
}

export function expectedNoteAt(score: ParsedScore, time: number): ScoreNote | null {
  return (
    score.notes.find(
      (note) => !note.isRest && note.midi !== null && time >= note.start && time < note.start + note.duration,
    ) ?? null
  );
}

export function measureAt(score: ParsedScore, time: number): number {
  const measure = score.measures.find((item) => time >= item.start && time < item.end);
  return measure?.number ?? score.measures.at(-1)?.number ?? 1;
}

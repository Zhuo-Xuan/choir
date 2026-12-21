import { Soundfont } from "smplr";
import type { ParsedScore, ScoreNote } from "@/lib/score-parser";

export type PlaybackListener = (time: number, playing: boolean) => void;

/**
 * Piano playback engine. It knows nothing about the microphone or the page layout.
 * Speed changes stretch time. They do not transpose the notes.
 */
export class PianoEngine {
  private context: AudioContext | null = null;
  private piano: Soundfont | null = null;
  private score: ParsedScore | null = null;
  private playing = false;
  private speed = 1;
  private offset = 0;
  private startedAt = 0;
  private frame = 0;
  private stopHandles: Array<() => void> = [];
  private listeners = new Set<PlaybackListener>();

  async load(score: ParsedScore): Promise<void> {
    this.stop();
    this.score = score;
    this.offset = 0;
    if (!this.context) {
      this.context = new AudioContext();
    }
    if (!this.piano) {
      this.piano = Soundfont(this.context, {
        instrument: "acoustic_grand_piano",
        kit: "MusyngKite",
      });
      await this.piano.load;
    }
  }

  onTick(listener: PlaybackListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getSpeed(): number {
    return this.speed;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  currentTime(): number {
    if (!this.playing || !this.context) {
      return this.offset;
    }
    return this.offset + (this.context.currentTime - this.startedAt) * this.speed;
  }

  async play(): Promise<void> {
    if (!this.score || !this.context || !this.piano) {
      throw new Error("Load a vocal part before playing.");
    }
    if (this.context.state === "suspended") {
      await this.context.resume();
    }
    this.playing = true;
    this.startedAt = this.context.currentTime;
    this.scheduleFrom(this.offset);
    this.tick();
  }

  pause(): void {
    if (!this.playing) {
      return;
    }
    this.offset = this.currentTime();
    this.playing = false;
    this.clearScheduled();
    this.emit();
  }

  restart(): void {
    this.seek(0);
  }

  seek(time: number): void {
    const wasPlaying = this.playing;
    this.pause();
    this.offset = Math.max(0, Math.min(time, this.score?.duration ?? 0));
    this.emit();
    if (wasPlaying) {
      void this.play();
    }
  }

  seekMeasure(measureNumber: number): void {
    const measure = this.score?.measures.find((item) => item.number === measureNumber);
    this.seek(measure?.start ?? 0);
  }

  setSpeed(speed: number): void {
    const time = this.currentTime();
    const wasPlaying = this.playing;
    this.pause();
    this.speed = speed;
    this.offset = time;
    if (wasPlaying) {
      void this.play();
    } else {
      this.emit();
    }
  }

  dispose(): void {
    this.stop();
    void this.context?.close();
    this.context = null;
    this.piano = null;
  }

  private stop(): void {
    this.playing = false;
    this.clearScheduled();
    if (this.frame) {
      cancelAnimationFrame(this.frame);
      this.frame = 0;
    }
  }

  private scheduleFrom(fromTime: number): void {
    if (!this.score || !this.context || !this.piano) {
      return;
    }
    const now = this.context.currentTime;
    for (const note of this.score.notes) {
      if (note.isRest || note.midi === null) {
        continue;
      }
      const end = note.start + note.duration;
      if (end <= fromTime) {
        continue;
      }
      const startDelay = Math.max(0, note.start - fromTime) / this.speed;
      const duration = (end - Math.max(note.start, fromTime)) / this.speed;
      const handle = this.piano.start({
        note: note.midi,
        time: now + startDelay,
        duration,
        velocity: 90,
      });
      this.stopHandles.push(() => handle.stop());
    }
  }

  private clearScheduled(): void {
    for (const stop of this.stopHandles) {
      stop();
    }
    this.stopHandles = [];
    this.piano?.stop();
  }

  private tick = (): void => {
    if (!this.playing) {
      return;
    }
    const time = this.currentTime();
    if (this.score && time >= this.score.duration) {
      this.offset = this.score.duration;
      this.playing = false;
      this.clearScheduled();
      this.emit();
      return;
    }
    this.emit();
    this.frame = requestAnimationFrame(this.tick);
  };

  private emit(): void {
    const time = this.currentTime();
    for (const listener of this.listeners) {
      listener(time, this.playing);
    }
  }
}

export function playableNotes(score: ParsedScore): ScoreNote[] {
  return score.notes.filter((note) => !note.isRest && note.midi !== null);
}

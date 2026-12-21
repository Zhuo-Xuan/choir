import { frequencyToMidi } from "@/lib/score-parser";

export type PitchReading = {
  frequency: number | null;
  midi: number | null;
  rms: number;
  clarity: number;
  reliable: boolean;
};

export type PitchFeedback = "correct" | "high" | "low" | "none" | "unreliable";

const MIN_FREQUENCY = 70;
const MAX_FREQUENCY = 1000;
const RMS_GATE = 0.015;
const CLARITY_GATE = 0.9;

/**
 * Real-time pitch detector using the YIN algorithm.
 * Silence and weak signals are reported as no pitch, not as a guessed note.
 */
export class PitchDetector {
  private context: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private buffer: Float32Array | null = null;

  async start(): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: false,
      },
    });
    this.context = new AudioContext();
    this.source = this.context.createMediaStreamSource(this.stream);
    this.analyser = this.context.createAnalyser();
    this.analyser.fftSize = 2048;
    this.source.connect(this.analyser);
    this.buffer = new Float32Array(new ArrayBuffer(this.analyser.fftSize * 4));
  }

  read(): PitchReading {
    if (!this.analyser || !this.buffer || !this.context) {
      return { frequency: null, midi: null, rms: 0, clarity: 0, reliable: false };
    }
    this.analyser.getFloatTimeDomainData(this.buffer as Float32Array<ArrayBuffer>);
    const rms = rootMeanSquare(this.buffer);
    if (rms < RMS_GATE) {
      return { frequency: null, midi: null, rms, clarity: 0, reliable: false };
    }

    const yin = yinPitch(this.buffer, this.context.sampleRate);
    if (!yin || yin.frequency < MIN_FREQUENCY || yin.frequency > MAX_FREQUENCY) {
      return { frequency: null, midi: null, rms, clarity: yin?.clarity ?? 0, reliable: false };
    }

    const reliable = yin.clarity >= CLARITY_GATE;
    return {
      frequency: yin.frequency,
      midi: frequencyToMidi(yin.frequency),
      rms,
      clarity: yin.clarity,
      reliable,
    };
  }

  stop(): void {
    this.source?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    void this.context?.close();
    this.context = null;
    this.stream = null;
    this.analyser = null;
    this.source = null;
    this.buffer = null;
  }
}

export function comparePitch(detectedMidi: number | null, expectedMidi: number | null, reliable: boolean): PitchFeedback {
  if (expectedMidi === null) {
    return detectedMidi === null ? "none" : "unreliable";
  }
  if (detectedMidi === null) {
    return "none";
  }
  if (!reliable) {
    return "unreliable";
  }
  const cents = (detectedMidi - expectedMidi) * 100;
  if (Math.abs(cents) <= 50) {
    return "correct";
  }
  return cents > 0 ? "high" : "low";
}

function rootMeanSquare(buffer: Float32Array): number {
  let sum = 0;
  for (const sample of buffer) {
    sum += sample * sample;
  }
  return Math.sqrt(sum / buffer.length);
}

function yinPitch(
  buffer: Float32Array,
  sampleRate: number,
): { frequency: number; clarity: number } | null {
  const half = Math.floor(buffer.length / 2);
  const yinBuffer = new Float32Array(half);
  for (let tau = 1; tau < half; tau += 1) {
    let sum = 0;
    for (let index = 0; index < half; index += 1) {
      const delta = buffer[index] - buffer[index + tau];
      sum += delta * delta;
    }
    yinBuffer[tau] = sum;
  }

  yinBuffer[0] = 1;
  let running = 0;
  for (let tau = 1; tau < half; tau += 1) {
    running += yinBuffer[tau];
    yinBuffer[tau] = running === 0 ? 1 : (yinBuffer[tau] * tau) / running;
  }

  const threshold = 0.15;
  let tauEstimate = -1;
  for (let tau = 2; tau < half; tau += 1) {
    if (yinBuffer[tau] < threshold) {
      while (tau + 1 < half && yinBuffer[tau + 1] < yinBuffer[tau]) {
        tau += 1;
      }
      tauEstimate = tau;
      break;
    }
  }
  if (tauEstimate === -1) {
    return null;
  }

  const betterTau = parabolicTau(yinBuffer, tauEstimate);
  const clarity = 1 - yinBuffer[tauEstimate];
  return { frequency: sampleRate / betterTau, clarity };
}

function parabolicTau(yinBuffer: Float32Array, tau: number): number {
  if (tau <= 0 || tau >= yinBuffer.length - 1) {
    return tau;
  }
  const left = yinBuffer[tau - 1];
  const center = yinBuffer[tau];
  const right = yinBuffer[tau + 1];
  const denominator = 2 * (2 * center - right - left);
  if (denominator === 0) {
    return tau;
  }
  return tau + (right - left) / denominator;
}

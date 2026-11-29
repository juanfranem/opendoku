/**
 * Sound and vibration feedback. Sounds are synthesised with the Web Audio API
 * (no audio files, see decision D-011); vibration uses the Vibration API where
 * the browser supports it (not on iOS).
 */
export type FeedbackEvent = 'input' | 'error' | 'success';

export const canVibrate = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

let audio: AudioContext | null = null;

/** Created lazily inside a user gesture, as browsers require for audio. */
function context(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
  return audio;
}

interface Note {
  frequency: number;
  /** Start offset and length, in seconds. */
  at: number;
  length: number;
  type?: OscillatorType;
  volume?: number;
}

const SOUNDS: Record<FeedbackEvent, Note[]> = {
  // A short, soft tick.
  input: [{ frequency: 880, at: 0, length: 0.05, volume: 0.08 }],
  // Two low descending tones.
  error: [
    { frequency: 330, at: 0, length: 0.12, type: 'triangle', volume: 0.18 },
    { frequency: 247, at: 0.12, length: 0.18, type: 'triangle', volume: 0.18 },
  ],
  // Rising C major arpeggio.
  success: [523.25, 659.25, 783.99, 1046.5].map((frequency, i) => ({
    frequency,
    at: i * 0.11,
    length: i === 3 ? 0.45 : 0.14,
    volume: 0.14,
  })),
};

const VIBRATIONS: Record<FeedbackEvent, number[]> = {
  input: [10],
  error: [40, 60, 40],
  success: [30, 50, 30, 50, 80],
};

export function playSound(event: FeedbackEvent): void {
  const ctx = context();
  if (!ctx) return;
  for (const note of SOUNDS[event]) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = note.type ?? 'sine';
    osc.frequency.value = note.frequency;
    // Quick attack and exponential release avoid audible clicks.
    const t0 = ctx.currentTime + note.at;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(note.volume ?? 0.1, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + note.length);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + note.length + 0.02);
  }
}

export function vibrate(event: FeedbackEvent): void {
  if (canVibrate()) navigator.vibrate(VIBRATIONS[event]);
}

/**
 * Celebration sounds, synthesised with the Web Audio API — no audio files to
 * ship or licence. Browsers only allow sound after a tap, which is why sounds
 * are played from the Collect and Hooray buttons. If audio can't start
 * (old browser, muted policy), every call quietly does nothing: a missing
 * "ding" must never break the collect flow.
 */
import type { Recipe } from "./recipe";

export type SoundName = Recipe["sound"];

let context: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    if (!context) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return null;
  }
}

/** One note with a quick attack and an exponential tail. */
function tone(ctx: AudioContext, freq: number, start: number, length: number, type: OscillatorType, volume: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
}

/** A short burst of filtered noise — a drum hit. */
function hit(ctx: AudioContext, start: number, volume: number) {
  const length = 0.08;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = 900;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start(start);
}

const SOUNDS: Record<Exclude<SoundName, "none">, (ctx: AudioContext, t: number) => void> = {
  chime: (ctx, t) => {
    tone(ctx, 1318.5, t, 0.6, "sine", 0.25); // E6
    tone(ctx, 1975.5, t + 0.12, 0.9, "sine", 0.2); // B6
  },
  pop: (ctx, t) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.exponentialRampToValueAtTime(180, t + 0.12);
    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.2);
  },
  drumroll: (ctx, t) => {
    for (let i = 0; i < 16; i++) hit(ctx, t + i * 0.055, 0.15 + i * 0.02);
    hit(ctx, t + 0.95, 0.7);
    tone(ctx, 523.25, t + 0.95, 0.7, "triangle", 0.25); // C5
    tone(ctx, 783.99, t + 0.95, 0.7, "triangle", 0.2); // G5
  },
  fanfare: (ctx, t) => {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((f, i) => tone(ctx, f, t + i * 0.13, i === 3 ? 1.1 : 0.25, "square", 0.08));
    notes.forEach((f) => tone(ctx, f, t + 0.52, 1.1, "triangle", 0.12));
  },
};

export function playSound(name: SoundName): void {
  if (name === "none" || typeof window === "undefined") return;
  const ctx = audio();
  if (!ctx) return;
  try {
    SOUNDS[name](ctx, ctx.currentTime + 0.02);
  } catch (error) {
    console.warn(`[sound] could not play ${name}`, error);
  }
}

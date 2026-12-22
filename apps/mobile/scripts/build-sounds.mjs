// Makes the game's sound effects in assets/sounds/ (R-05) from code, so they
// have no licence to track. The WAVs are committed; run this after changing
// a sound: `pnpm --filter @frisch-whist/mobile sounds:generate`.
//
// Card sounds are short bursts of filtered noise, like paper; results are a
// few soft plucked notes. The noise comes from a seeded generator, so the
// output is the same on every run.

import { Buffer } from "node:buffer";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "assets", "sounds");
const RATE = 44100;

/** A seeded generator of numbers in [-1, 1) (mulberry32). */
function noiseSource(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 31 - 1;
  };
}

/** An empty sound of `seconds`. */
const silence = (seconds) => new Float64Array(Math.round(seconds * RATE));

/**
 * Adds band-passed noise: `from` and `to` are the band's centre in Hz at the
 * start and end, `attack` the share of the time spent getting louder.
 */
function addNoise(sound, { at = 0, seconds, from, to = from, attack, gain, seed }) {
  const noise = noiseSource(seed);
  const length = Math.round(seconds * RATE);
  const start = Math.round(at * RATE);
  let low = 0;
  let band = 0;
  for (let i = 0; i < length && start + i < sound.length; i++) {
    const x = i / length;
    const envelope = x < attack ? x / attack : ((1 - x) / (1 - attack)) ** 2;
    // A state-variable filter; its band output is the paper-like part.
    const f = 2 * Math.sin((Math.PI * (from + (to - from) * x)) / RATE);
    low += f * band;
    band += f * (noise() - low - band);
    sound[start + i] += band * envelope * gain;
  }
}

/** Adds a plucked note: a sine with two quieter overtones, fading out. */
function addNote(sound, { at = 0, seconds, hz, gain }) {
  const length = Math.round(seconds * RATE);
  const start = Math.round(at * RATE);
  for (let i = 0; i < length && start + i < sound.length; i++) {
    const t = i / RATE;
    const attack = Math.min(1, t / 0.005);
    const release = Math.min(1, (length - i) / (0.03 * RATE));
    const decay = Math.exp((-5 * t) / seconds);
    const wave =
      Math.sin(2 * Math.PI * hz * t) +
      0.3 * Math.exp(-8 * t) * Math.sin(4 * Math.PI * hz * t) +
      0.12 * Math.exp(-16 * t) * Math.sin(8 * Math.PI * hz * t);
    sound[start + i] += wave * attack * release * decay * gain;
  }
}

function card() {
  const sound = silence(0.12);
  addNoise(sound, { seconds: 0.07, from: 2600, to: 1200, attack: 0.05, gain: 1, seed: 1 });
  addNote(sound, { seconds: 0.09, hz: 130, gain: 0.35 });
  return sound;
}

function deal() {
  const sound = silence(0.62);
  for (let i = 0; i < 13; i++) {
    addNoise(sound, {
      at: i * 0.042,
      seconds: 0.05,
      from: 3000 + (i % 3) * 300,
      to: 1800,
      attack: 0.1,
      gain: 0.8,
      seed: 10 + i,
    });
  }
  return sound;
}

function trick() {
  const sound = silence(0.28);
  addNoise(sound, { seconds: 0.27, from: 1200, to: 2800, attack: 0.4, gain: 0.8, seed: 30 });
  return sound;
}

function frisch() {
  const sound = silence(0.5);
  addNoise(sound, { seconds: 0.3, from: 1400, to: 3000, attack: 0.4, gain: 0.8, seed: 40 });
  addNoise(sound, {
    at: 0.2,
    seconds: 0.3,
    from: 3000,
    to: 1200,
    attack: 0.4,
    gain: 0.8,
    seed: 41,
  });
  return sound;
}

function notes(seconds, list) {
  const sound = silence(seconds);
  for (const [at, hz, length] of list) {
    addNote(sound, { at, hz, seconds: length, gain: 0.6 });
  }
  return sound;
}

const G4 = 392;
const E4 = 329.63;
const C4 = 261.63;
const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;

/** Each sound, and how loud its loudest moment is (1 is the maximum). */
const SOUNDS = {
  card: [card(), 0.5],
  deal: [deal(), 0.35],
  trick: [trick(), 0.3],
  frisch: [frisch(), 0.35],
  "round-made": [
    notes(0.75, [
      [0, C5, 0.4],
      [0.1, E5, 0.4],
      [0.2, G5, 0.55],
    ]),
    0.4,
  ],
  "round-missed": [
    notes(0.75, [
      [0, E4, 0.4],
      [0.17, C4, 0.55],
    ]),
    0.4,
  ],
  "game-over": [
    notes(1.4, [
      [0, G4, 0.4],
      [0.13, C5, 0.4],
      [0.26, E5, 0.4],
      [0.39, G5, 0.5],
      [0.58, C6, 0.8],
    ]),
    0.45,
  ],
};

/** A mono 16-bit WAV file, scaled so its peak is `peak`. */
function wav(sound, peak) {
  const loudest = sound.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  const bytes = sound.length * 2;
  const file = Buffer.alloc(44 + bytes);
  file.write("RIFF", 0, "ascii");
  file.writeUInt32LE(36 + bytes, 4);
  file.write("WAVEfmt ", 8, "ascii");
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20); // PCM
  file.writeUInt16LE(1, 22); // mono
  file.writeUInt32LE(RATE, 24);
  file.writeUInt32LE(RATE * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36, "ascii");
  file.writeUInt32LE(bytes, 40);
  sound.forEach((value, i) => {
    file.writeInt16LE(Math.round((value / loudest) * peak * 32767), 44 + i * 2);
  });
  return file;
}

mkdirSync(out, { recursive: true });
for (const [name, [sound, peak]] of Object.entries(SOUNDS)) {
  const file = wav(sound, peak);
  writeFileSync(join(out, `${name}.wav`), file);
  console.log(
    `${name}.wav  ${(sound.length / RATE).toFixed(2)}s  ${(file.length / 1024).toFixed(0)} KB`,
  );
}

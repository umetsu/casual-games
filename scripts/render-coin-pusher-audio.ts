import { mkdir, writeFile } from 'node:fs/promises';

const rate = 16000;
const beat = 60 / 116;
const bars = [
  { bass: 45, chord: [57, 61, 64, 71], tune: [76, 73, 71, 69] },
  { bass: 50, chord: [57, 62, 66, 69], tune: [74, 78, 76, 69] },
  { bass: 47, chord: [59, 62, 66, 73], tune: [71, 74, 73, 66] },
  { bass: 52, chord: [56, 59, 64, 66], tune: [68, 71, 76, 73] },
  { bass: 45, chord: [57, 61, 64, 71], tune: [69, 73, 76, 81] },
  { bass: 42, chord: [54, 57, 61, 64], tune: [78, 76, 73, 69] },
  { bass: 47, chord: [57, 59, 62, 66], tune: [74, 71, 69, 66] },
  { bass: 52, chord: [56, 59, 64, 66], tune: [68, 71, 69, 76] },
];
const music = new Float64Array(Math.round(bars.length * 4 * beat * rate));

function pluck(
  buffer: Float64Array,
  note: number,
  startSeconds: number,
  length: number,
  gain: number,
  decay: number,
  color = 0.15,
) {
  const start = Math.round(startSeconds * rate);
  const size = Math.min(Math.round(length * rate), buffer.length - start);
  const frequency = 440 * 2 ** ((note - 69) / 12);
  for (let i = 0; i < size; i++) {
    const t = i / rate;
    const phase = t * 2 * Math.PI * frequency;
    const envelope = Math.min(1, t / 0.008, (length - t) / 0.035) * Math.exp(-t / decay);
    const sound = Math.sin(phase) + color * Math.sin(2 * phase) + 0.07 * Math.sin(3.01 * phase);
    buffer[start + i] += gain * Math.max(0, envelope) * sound;
  }
}

function percussion(buffer: Float64Array, startSeconds: number, gain: number, seed: number) {
  const start = Math.round(startSeconds * rate);
  let noise = seed | 0;
  for (let i = 0; i < 0.065 * rate && start + i < buffer.length; i++) {
    noise = (noise * 1664525 + 1013904223) | 0;
    const t = i / rate;
    const hiss = noise / 2147483648;
    buffer[start + i] += gain * hiss * Math.min(1, t / 0.002) * Math.exp(-t / 0.013);
  }
}

for (const [barIndex, bar] of bars.entries()) {
  const start = barIndex * 4 * beat;
  for (const offset of [0, 1.5, 2.5]) {
    pluck(music, bar.bass, start + offset * beat, beat * 0.8, 0.14, 0.28, 0.1);
  }
  for (const offset of [0.5, 2]) {
    for (const note of bar.chord) pluck(music, note, start + offset * beat, beat, 0.039, 0.22, 0.1);
  }
  for (const [index, offset] of [0.25, 1.25, 2.5, 3.3].entries()) {
    pluck(music, bar.tune[index], start + offset * beat, beat * 0.62, 0.105, 0.16, 0.27);
  }
  for (const [index, offset] of [0, 0.75, 1.5, 2.5, 3.5].entries()) {
    percussion(music, start + offset * beat, 0.035, barIndex * 41 + index + 1);
  }
}

function metal(
  buffer: Float64Array,
  startSeconds: number,
  fundamental: number,
  gain: number,
  decay: number,
) {
  const start = Math.round(startSeconds * rate);
  for (let i = start; i < buffer.length; i++) {
    const t = (i - start) / rate;
    const phase = 2 * Math.PI * fundamental * t;
    const tone =
      0.55 * Math.sin(phase) + 0.3 * Math.sin(phase * 1.487) + 0.15 * Math.sin(phase * 2.23);
    buffer[i] += tone * gain * Math.min(1, t / 0.002) * Math.exp(-t / decay);
  }
}

const drop = new Float64Array(Math.round(0.22 * rate));
metal(drop, 0, 1090, 0.34, 0.023);
metal(drop, 0.055, 1780, 0.3, 0.035);
const payout = new Float64Array(Math.round(0.42 * rate));
metal(payout, 0, 1320, 0.22, 0.055);
metal(payout, 0.035, 1660, 0.28, 0.065);
metal(payout, 0.11, 2190, 0.24, 0.09);
pluck(payout, 88, 0.12, 0.28, 0.09, 0.17, 0.2);

const jackpot = new Float64Array(Math.round(0.8 * rate));
for (const [index, frequency] of [1160, 1510, 1930, 2480, 2930].entries()) {
  metal(jackpot, index * 0.095, frequency, 0.24, 0.12);
}
metal(jackpot, 0.41, 3650, 0.22, 0.18);

function encode(samples: Float64Array) {
  const bytes = Buffer.alloc(44 + samples.length * 2);
  bytes.write('RIFF', 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write('WAVEfmt ', 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(1, 22);
  bytes.writeUInt32LE(rate, 24);
  bytes.writeUInt32LE(rate * 2, 28);
  bytes.writeUInt16LE(2, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write('data', 36);
  bytes.writeUInt32LE(samples.length * 2, 40);
  for (const [index, sample] of samples.entries()) {
    const fade = Math.min(1, index / 64, (samples.length - index - 1) / 64);
    bytes.writeInt16LE(
      Math.round(Math.min(1, Math.max(-1, sample * fade)) * 32767),
      44 + index * 2,
    );
  }
  return bytes;
}

const folder = new URL('../games/coin-pusher/assets/audio/', import.meta.url);
await mkdir(folder, { recursive: true });
await Promise.all([
  writeFile(new URL('cabinet-v1.wav', folder), encode(music)),
  writeFile(new URL('drop-v1.wav', folder), encode(drop)),
  writeFile(new URL('payout-v1.wav', folder), encode(payout)),
  writeFile(new URL('jackpot-v1.wav', folder), encode(jackpot)),
]);

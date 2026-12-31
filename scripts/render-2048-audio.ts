import { mkdir, writeFile } from 'node:fs/promises';

const rate = 16000;
const beat = 60 / 96;
const bars = [
  { bass: 42, pad: [54, 57, 61, 64], lead: [69, 76, 73, 69] },
  { bass: 38, pad: [54, 57, 61, 66], lead: [66, 73, 74, 69] },
  { bass: 45, pad: [57, 61, 64, 71], lead: [73, 76, 71, 76] },
  { bass: 40, pad: [56, 59, 61, 64], lead: [68, 71, 73, 71] },
  { bass: 42, pad: [54, 57, 61, 64], lead: [73, 76, 69, 73] },
  { bass: 38, pad: [54, 57, 61, 66], lead: [74, 73, 69, 66] },
  { bass: 45, pad: [57, 61, 64, 71], lead: [69, 71, 76, 73] },
  { bass: 40, pad: [56, 59, 61, 64], lead: [71, 68, 73, 71] },
];
const samples = new Float64Array(Math.round(bars.length * 4 * beat * rate));

function tone(
  samples: Float64Array,
  note: number,
  time: number,
  seconds: number,
  gain: number,
  attack: number,
  release: number,
  decay: number,
  brightness: number,
) {
  const start = Math.round(time * rate);
  const count = Math.min(Math.round(seconds * rate), samples.length - start);
  const frequency = 440 * 2 ** ((note - 69) / 12);
  for (let i = 0; i < count; i++) {
    const t = i / rate;
    const phase = 2 * Math.PI * frequency * t;
    const envelope = Math.min(1, t / attack, (seconds - t) / release) * Math.exp(-t / decay);
    const sound = Math.sin(phase) + brightness * Math.sin(phase * 2) + 0.04 * Math.sin(phase * 3);
    samples[start + i] += gain * envelope * sound;
  }
}

for (const [index, bar] of bars.entries()) {
  const start = index * 4 * beat;
  for (const note of bar.pad) {
    tone(samples, note, start, 4 * beat - 0.02, 0.039, 0.22, 0.26, 5, 0.11);
  }
  for (const offset of [0, 2, 3.5]) {
    tone(samples, bar.bass, start + offset * beat, beat * 0.44, 0.09, 0.025, 0.1, 0.46, 0.12);
  }
  for (const [step, offset] of [0.25, 1.25, 2.5, 3.25].entries()) {
    tone(samples, bar.lead[step], start + offset * beat, beat * 0.62, 0.12, 0.03, 0.18, 0.38, 0.28);
  }
}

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
    bytes.writeInt16LE(Math.round(Math.min(1, Math.max(-1, sample)) * 32767), 44 + index * 2);
  }
  return bytes;
}

const folder = new URL('../games/2048/assets/audio/', import.meta.url);
await mkdir(folder, { recursive: true });
await writeFile(new URL('focus-v1.wav', folder), encode(samples));

const slide = new Float64Array(Math.round(0.14 * rate));
tone(slide, 62, 0, 0.14, 0.23, 0.008, 0.075, 0.04, 0.16);
const merge = new Float64Array(Math.round(0.3 * rate));
tone(merge, 69, 0, 0.22, 0.28, 0.012, 0.1, 0.16, 0.25);
tone(merge, 73, 0.075, 0.225, 0.22, 0.012, 0.1, 0.16, 0.2);
await writeFile(new URL('slide-v1.wav', folder), encode(slide));
await writeFile(new URL('merge-v1.wav', folder), encode(merge));

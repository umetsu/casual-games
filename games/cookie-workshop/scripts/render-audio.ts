import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// オリジナルの軽いカフェ風ループと、木琴系の効果音を生成する。
const rate = 22050;
const beat = 60 / 112;
const chords = [
  [48, 55, 64, 67],
  [45, 52, 60, 64],
  [50, 57, 65, 69],
  [43, 55, 62, 65],
  [48, 55, 64, 69],
  [41, 53, 60, 64],
  [50, 57, 65, 67],
  [43, 55, 62, 65],
];
const melody = [
  [72, 76, 74, 67],
  [69, 72, 76, 74],
  [77, 74, 69, 72],
  [71, 74, 67, 69],
  [76, 79, 76, 72],
  [69, 72, 77, 76],
  [74, 77, 72, 69],
  [71, 67, 74, 71],
];

function tone(
  samples: Float64Array,
  note: number,
  start: number,
  duration: number,
  gain: number,
  decay: number,
) {
  const frequency = 440 * 2 ** ((note - 69) / 12);
  const offset = Math.round(start * rate);
  for (let i = 0; i < Math.min(Math.round(duration * rate), samples.length - offset); i++) {
    const t = i / rate;
    const amp = Math.max(0, Math.min(1, t / 0.008, (duration - t) / 0.045)) * Math.exp(-t / decay);
    const phase = 2 * Math.PI * frequency * t;
    samples[offset + i] +=
      gain * amp * (Math.sin(phase) + 0.2 * Math.sin(2 * phase) + 0.08 * Math.sin(3 * phase));
  }
}

function encode(samples: Float64Array, name: string) {
  const buffer = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++)
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-f',
      's16le',
      '-ar',
      String(rate),
      '-ac',
      '1',
      '-i',
      'pipe:0',
      '-codec:a',
      'libmp3lame',
      '-b:a',
      '48k',
      fileURLToPath(new URL('../assets/audio/' + name + '-v1.mp3', import.meta.url)),
    ],
    { input: buffer },
  );
}

const music = new Float64Array(Math.round(chords.length * 4 * beat * rate));
for (const [bar, chord] of chords.entries()) {
  const start = bar * 4 * beat;
  for (const offset of [0, 2]) tone(music, chord[0], start + offset * beat, beat * 0.8, 0.11, 0.25);
  for (const offset of [0.5, 1.5, 2.5, 3.5]) {
    for (const note of chord.slice(1))
      tone(music, note, start + offset * beat, beat * 0.4, 0.04, 0.15);
  }
  for (const [index, offset] of [0, 0.75, 2, 3.25].entries())
    tone(music, melody[bar][index], start + offset * beat, beat * 0.65, 0.12, 0.19);
}
encode(music, 'bakery');
const tap = new Float64Array(Math.round(0.115 * rate));
tone(tap, 84, 0, 0.11, 0.26, 0.035);
encode(tap, 'tap');
const purchase = new Float64Array(Math.round(0.39 * rate));
for (const [i, note] of [72, 76, 79].entries()) tone(purchase, note, i * 0.08, 0.22, 0.23, 0.09);
encode(purchase, 'purchase');

// 新しい種類が現れたことを知らせる、明るいベル風の短い達成音。
const appearance = new Float64Array(Math.round(0.72 * rate));
for (const [index, note] of [76, 79, 84, 88].entries()) {
  tone(appearance, note, index * 0.075, 0.43, 0.17, 0.17);
}
tone(appearance, 72, 0.23, 0.47, 0.1, 0.23);
tone(appearance, 91, 0.24, 0.42, 0.08, 0.12);
encode(appearance, 'appearance');

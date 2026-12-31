import { mkdir, writeFile } from 'node:fs/promises';

const RATE = 16000;
const angular = 2 * Math.PI;

function wave(seconds: number, voices: readonly ReturnType<typeof voice>[]) {
  const length = Math.round(seconds * RATE);
  const samples = new Float64Array(length);
  for (const voice of voices) {
    const frequency = 440 * 2 ** ((voice.note - 69) / 12);
    const start = Math.round(voice.start * RATE);
    const count = Math.min(Math.round(voice.duration * RATE), length - start);
    for (let i = 0; i < count; i++) {
      const t = i / RATE;
      const attack = Math.min(1, t / voice.attack);
      const release = Math.min(1, (voice.duration - t) / voice.release);
      const decay = Math.exp(-t / voice.decay);
      const phase = angular * frequency * t;
      const tone = Math.sin(phase) + 0.18 * Math.sin(phase * 2) + 0.06 * Math.sin(phase * 3);
      samples[start + i] += tone * attack * release * decay * voice.gain;
    }
  }

  const bytes = new Uint8Array(44 + 2 * length);
  const data = new DataView(bytes.buffer);
  const tag = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index++) {
      bytes[offset + index] = value.charCodeAt(index);
    }
  };
  tag(0, 'RIFF');
  data.setUint32(4, bytes.length - 8, true);
  tag(8, 'WAVE');
  tag(12, 'fmt ');
  data.setUint32(16, 16, true);
  data.setUint16(20, 1, true);
  data.setUint16(22, 1, true);
  data.setUint32(24, RATE, true);
  data.setUint32(28, RATE * 2, true);
  data.setUint16(32, 2, true);
  data.setUint16(34, 16, true);
  tag(36, 'data');
  data.setUint32(40, 2 * length, true);
  for (let index = 0; index < length; index++) {
    const value = Math.min(1, Math.max(-1, samples[index]));
    data.setInt16(44 + 2 * index, Math.round(value * 32767), true);
  }
  return bytes;
}

function voice(
  note: number,
  start: number,
  duration: number,
  gain: number,
  attack = 0.009,
  release = 0.14,
  decay = 0.6,
) {
  return { note, start, duration, gain, attack, release, decay };
}

function ambience() {
  // A bright, gently bouncing D-major loop at 108 BPM.
  const beat = 60 / 108;
  const bars = [
    { bass: 50, chord: [62, 66, 69], melody: [74, 78, 76, 81, 78, 76] },
    { bass: 49, chord: [61, 64, 69], melody: [73, 76, 81, 79, 76, 73] },
    { bass: 47, chord: [59, 62, 66], melody: [71, 74, 78, 76, 74, 78] },
    { bass: 43, chord: [59, 62, 67], melody: [79, 74, 76, 83, 81, 79] },
    { bass: 52, chord: [59, 64, 67], melody: [76, 79, 78, 83, 79, 76] },
    { bass: 45, chord: [61, 64, 69], melody: [73, 76, 81, 76, 79, 76] },
    { bass: 42, chord: [62, 66, 69], melody: [78, 81, 86, 81, 78, 76] },
    { bass: 45, chord: [61, 64, 69], melody: [73, 76, 79, 76, 73, 76] },
  ];
  const melodyBeats = [0, 0.5, 1.5, 2, 3, 3.5];
  const voices = [];
  for (const [index, bar] of bars.entries()) {
    const start = index * 4 * beat;
    for (const offset of [0, 2]) {
      voices.push(voice(bar.bass, start + offset * beat, beat * 1.4, 0.16, 0.014, 0.1, 0.35));
    }
    for (const offset of [0.5, 1.5, 2.5, 3.5]) {
      for (const note of bar.chord) {
        voices.push(voice(note, start + offset * beat, beat * 0.43, 0.048, 0.006, 0.07, 0.2));
      }
    }
    for (const [step, note] of bar.melody.entries()) {
      const length = step === 1 || step === 3 ? 0.84 : 0.42;
      voices.push(
        voice(note, start + melodyBeats[step] * beat, beat * length, 0.19, 0.009, 0.08, 0.27),
      );
    }
  }
  return wave(4 * beat * bars.length, voices);
}

function chime(notes: readonly number[]) {
  const voices = notes.map((note, index) => voice(note, index * 0.085, 0.38, 0.29));
  return wave(0.4 + notes.length * 0.085, voices);
}

function renderAudio() {
  return {
    'ambience-v2.wav': ambience(),
    'place-v1.wav': wave(0.14, [voice(58, 0, 0.14, 0.4, 0.004, 0.06, 0.06)]),
    'invalid-v1.wav': wave(0.18, [voice(43, 0, 0.18, 0.16, 0.008, 0.09, 0.08)]),
    'clear-1-v1.wav': chime([72, 76]),
    'clear-2-v1.wav': chime([67, 72, 76]),
    'clear-3-v1.wav': chime([65, 69, 74, 77, 81]),
    'clear-4-v1.wav': chime([62, 69, 74, 78, 81, 86, 90]),
    'finish-v1.wav': chime([69, 64, 62]),
  };
}

const folder = new URL('../games/block-puzzle/assets/audio/', import.meta.url);
await mkdir(folder, { recursive: true });
for (const [name, bytes] of Object.entries(renderAudio())) {
  await writeFile(new URL(name, folder), bytes);
}

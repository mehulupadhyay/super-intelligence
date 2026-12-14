/** Levels for the quiet tone pair that carries the beat.
 *  The music is not shifted. A sine at −16 dB has about 16% of the music's RMS.
 */

export const TONE_DB_DEFAULT = -16;
export const TONE_DB_MIN = -25;
export const TONE_DB_MAX = -10;
export const NOISE_DB = -24;
export const NOTCH_DB = -6;
/** Peak of the sine when there is no music and the tone slider is at its default. */
export const PURE_TONE_PEAK = 0.18;

export function dbToGain(db) {
  return 10 ** (db / 20);
}

export function clampToneDb(db) {
  const value = Number(db);
  if (!Number.isFinite(value)) return TONE_DB_DEFAULT;
  return Math.min(TONE_DB_MAX, Math.max(TONE_DB_MIN, Math.round(value)));
}

/** Oscillator gain for a sine whose RMS matches the requested level. */
export function toneGainValue({ musicRms, musicGain, toneDb }) {
  const db = clampToneDb(toneDb);
  if (!(musicRms > 1e-6)) {
    return PURE_TONE_PEAK * dbToGain(db - TONE_DB_DEFAULT);
  }
  const targetRms = musicRms * musicGain * dbToGain(db);
  return targetRms * Math.SQRT2;
}

/** Gain for a noise buffer that has already been scaled to RMS 1. */
export function noiseGainValue({ musicRms, musicGain }) {
  if (!(musicRms > 1e-6)) {
    return (PURE_TONE_PEAK / Math.SQRT2) * dbToGain(NOISE_DB - TONE_DB_DEFAULT);
  }
  return musicRms * musicGain * dbToGain(NOISE_DB);
}

/** Width of the gentle dip that keeps a low carrier from being masked. */
export function notchQ(carrierHz, beatHz) {
  const bandwidth = Math.max(0, beatHz) + 80;
  return carrierHz / bandwidth;
}

export function rms(samples) {
  let energy = 0;
  for (let i = 0; i < samples.length; i += 1) energy += samples[i] * samples[i];
  return Math.sqrt(energy / samples.length);
}

/** 0–1 gain for the tone, following the music. Quiet openings stay quiet. Loops stay smooth. */
export function toneRatio(mono, sampleRate) {
  const full = rms(mono);
  const out = new Float32Array(mono.length);
  if (!(full > 1e-6) || mono.length === 0) return out;
  const win = Math.max(8, Math.floor(sampleRate * 0.05));
  const block = new Float32Array(mono.length);
  for (let i = 0; i < mono.length; i += win) {
    const end = Math.min(mono.length, i + win);
    let energy = 0;
    for (let j = i; j < end; j += 1) energy += mono[j] * mono[j];
    const level = Math.sqrt(energy / (end - i));
    for (let j = i; j < end; j += 1) block[j] = level;
  }
  const attack = Math.exp(-1 / (sampleRate * 0.15));
  const release = Math.exp(-1 / (sampleRate * 0.4));
  let follow = 0;
  for (let pass = 0; pass < 2; pass += 1) {
    for (let i = 0; i < mono.length; i += 1) {
      const coef = block[i] > follow ? attack : release;
      follow = coef * follow + (1 - coef) * block[i];
      if (pass === 1) out[i] = Math.min(1, follow / full);
    }
  }
  return out;
}

/** One mix for both ears, so the tone is the only left/right difference. */
export function sameInBothEars(left, right = left) {
  const length = Math.min(left.length, right.length);
  const mix = new Float32Array(length);
  for (let i = 0; i < length; i += 1) mix[i] = 0.5 * (left[i] + right[i]);
  return { left: mix, right: mix };
}

export function renderTonePair({ leftHz, rightHz, sampleRate, seconds, amplitude }) {
  const count = Math.floor(seconds * sampleRate);
  const left = new Float32Array(count);
  const right = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const t = i / sampleRate;
    left[i] = amplitude * Math.sin(2 * Math.PI * leftHz * t);
    right[i] = amplitude * Math.sin(2 * Math.PI * rightHz * t);
  }
  return { left, right };
}

import { seamlessLoop } from "./loop.js";

const MAX_SECONDS = 10 * 60;

/** Decode a file to one mix, copied to both ears. The tones are added later. */
export async function decodeInstrumental(arrayBuffer) {
  const ctx = new OfflineAudioContext(1, 1, 44100);
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
  } catch {
    throw new Error("This file could not be read. Use wav, mp3, ogg, flac, or m4a.");
  }
  const length = Math.min(decoded.length, Math.floor(decoded.sampleRate * MAX_SECONDS));
  if (length < Math.floor(decoded.sampleRate * 0.25)) {
    throw new Error("That track is too short to play.");
  }
  const mix = new Float32Array(length);
  const left = decoded.getChannelData(0);
  const right = decoded.numberOfChannels > 1 ? decoded.getChannelData(1) : left;
  for (let i = 0; i < length; i += 1) mix[i] = 0.5 * (left[i] + right[i]);
  removeDc(mix);
  let peak = 0;
  for (let i = 0; i < length; i += 1) peak = Math.max(peak, Math.abs(mix[i]));
  if (peak < 1e-4) {
    throw new Error("That track is silent.");
  }
  scale(mix, 0.9 / peak);
  const looped = seamlessLoop(mix, decoded.sampleRate);
  let loopPeak = 0;
  for (let i = 0; i < looped.length; i += 1) loopPeak = Math.max(loopPeak, Math.abs(looped[i]));
  if (loopPeak > 0.9) scale(looped, 0.9 / loopPeak);
  return {
    left: looped,
    right: new Float32Array(looped),
    sampleRate: decoded.sampleRate,
    trimmed: decoded.length > length,
  };
}

function removeDc(data) {
  let mean = 0;
  for (let i = 0; i < data.length; i += 1) mean += data[i];
  mean /= data.length;
  for (let i = 0; i < data.length; i += 1) data[i] -= mean;
}

function scale(data, gain) {
  for (let i = 0; i < data.length; i += 1) data[i] *= gain;
}

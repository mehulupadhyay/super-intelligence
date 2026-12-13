const MAX_SECONDS = 10 * 60;

/** Decode a user file to one ear's worth of audio. The shift is applied later, at the chosen beat. */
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
  const mono = new Float32Array(length);
  const channels = decoded.numberOfChannels;
  for (let channel = 0; channel < channels; channel += 1) {
    const data = decoded.getChannelData(channel);
    for (let i = 0; i < length; i += 1) mono[i] += data[i];
  }
  const mix = 1 / channels;
  let mean = 0;
  for (let i = 0; i < length; i += 1) {
    mono[i] *= mix;
    mean += mono[i];
  }
  mean /= length;
  let peak = 0;
  for (let i = 0; i < length; i += 1) {
    mono[i] -= mean;
    peak = Math.max(peak, Math.abs(mono[i]));
  }
  if (peak < 1e-4) {
    throw new Error("That track is silent.");
  }
  const gain = 0.9 / peak;
  for (let i = 0; i < length; i += 1) mono[i] *= gain;
  return {
    samples: mono,
    sampleRate: decoded.sampleRate,
    trimmed: decoded.length > length,
  };
}

/** Both loop ends sit on silence so a short track can repeat for the session. */
export function fadeLoopEdges(data, sampleRate) {
  const fade = Math.min(Math.floor(sampleRate * 0.02), Math.floor(data.length / 8));
  for (let i = 0; i < fade; i += 1) {
    const weight = i / fade;
    data[i] *= weight;
    data[data.length - 1 - i] *= weight;
  }
}

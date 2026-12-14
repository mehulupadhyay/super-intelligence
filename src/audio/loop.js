/** Blend the end of a loop into its beginning so the join is one sample wide, not a fade to silence. */
export function seamlessLoop(data, sampleRate) {
  const fade = Math.min(Math.floor(sampleRate * 0.45), Math.floor(data.length / 3));
  if (fade < 8) return data;
  const out = new Float32Array(data.length - fade);
  for (let i = 0; i < out.length; i += 1) {
    if (i < fade) {
      const rise = Math.sin((0.5 * Math.PI * i) / fade);
      const fall = Math.cos((0.5 * Math.PI * i) / fade);
      out[i] = data[i] * rise + data[data.length - fade + i] * fall;
    } else {
      out[i] = data[i];
    }
  }
  return out;
}

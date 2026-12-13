/** Dual-mono Indian beds. Both ears receive the identical sample.
 *  Pitch differences live only in the binaural pair, never in the bed.
 */

export function renderBed(id, sampleRate = 44100) {
  if (id === "pure") {
    return new Float32Array(sampleRate);
  }
  const builders = {
    bansuri: renderBansuri,
    sitar: renderSitar,
    jalataranga: renderJala,
    tanpura: renderTanpura,
    nature: renderNature,
    ambient: renderAmbient,
  };
  const build = builders[id];
  if (!build) {
    throw new Error(`Unknown sound: ${id}`);
  }
  const { period, sample } = build(sampleRate);
  return looped(sample, period, sampleRate);
}

/** Two ears, the same samples. Beds never carry their own binaural difference. */
export function duplicateMono(samples) {
  return {
    left: samples,
    right: Float32Array.from(samples),
  };
}

function looped(sampleAt, period, sampleRate) {
  const out = new Float32Array(period);
  for (let i = 0; i < period; i += 1) {
    out[i] = sampleAt(i / sampleRate);
  }
  removeDc(out);
  const fade = Math.min(Math.floor(sampleRate * 0.02), Math.floor(period / 8));
  for (let i = 0; i < fade; i += 1) {
    const weight = i / fade;
    out[i] *= weight;
    out[period - 1 - i] *= weight;
  }
  normalize(out, 0.9);
  return out;
}

function removeDc(data) {
  let mean = 0;
  for (let i = 0; i < data.length; i += 1) mean += data[i];
  mean /= data.length;
  for (let i = 0; i < data.length; i += 1) data[i] -= mean;
}

function normalize(data, peak) {
  let max = 0;
  for (let i = 0; i < data.length; i += 1) max = Math.max(max, Math.abs(data[i]));
  if (max < 1e-8) return;
  const gain = peak / max;
  for (let i = 0; i < data.length; i += 1) data[i] *= gain;
}

function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function renderBansuri(sampleRate) {
  const sa = 174.61;
  const notes = {
    ni: sa * (15 / 16),
    sa,
    re: sa * (9 / 8),
    ga: sa * (5 / 4),
    ma: sa * (45 / 32),
    pa: sa * (3 / 2),
  };
  const phrase = [
    ["ni", 1.35],
    ["sa", 1.15],
    ["re", 1.05],
    ["ga", 1.4],
    ["ma", 1.25],
    ["ga", 0.85],
    ["pa", 1.55],
    ["ma", 1.05],
    ["ga", 1.1],
    ["re", 0.95],
    ["sa", 1.7],
  ];
  const periodSec = phrase.reduce((sum, note) => sum + note[1], 0);
  const period = Math.floor(periodSec * sampleRate);
  let elapsed = 0;
  const starts = phrase.map(([name, dur]) => {
    const at = elapsed;
    elapsed += dur;
    return { freq: notes[name], at, dur };
  });
  const rand = mulberry32(11);
  let breath = 0;
  let phase = 0;
  let lastT = 0;

  return {
    period,
    sample(t) {
      const local = t % periodSec;
      let current = starts[0];
      let previous = starts[starts.length - 1];
      for (let i = 0; i < starts.length; i += 1) {
        if (local >= starts[i].at) {
          current = starts[i];
          previous = starts[(i + starts.length - 1) % starts.length];
        }
      }
      const into = local - current.at;
      const glide = Math.min(1, into / 0.09);
      const freq = previous.freq + (current.freq - previous.freq) * glide;
      const vibrato = into > 0.28 ? 1 + 0.006 * Math.sin(2 * Math.PI * 5.1 * t) : 1;
      const dt = Math.max(0, t - lastT) || 1 / sampleRate;
      lastT = t;
      phase += 2 * Math.PI * freq * vibrato * dt;
      const env = Math.sin(Math.PI * Math.min(1, into / current.dur)) ** 0.6;
      const tone = Math.sin(phase) + 0.22 * Math.sin(2 * phase) + 0.05 * Math.sin(3 * phase);
      const white = rand() * 2 - 1;
      breath = breath * 0.97 + white * 0.03;
      return (tone * 0.72 + breath * 1.4) * env * 0.35;
    },
  };
}

function renderSitar(sampleRate) {
  const sa = 130.81;
  const hits = [
    { freq: sa, at: 0.15 },
    { freq: sa * 1.5, at: 2.4 },
    { freq: sa * 2, at: 4.7 },
    { freq: sa * (5 / 4) * 2, at: 7.1 },
    { freq: sa, at: 9.2 },
  ];
  const periodSec = 12;
  const period = Math.floor(periodSec * sampleRate);
  const plucks = hits.map((hit) => ({ ...hit, wave: karplus(hit.freq, 2.6, sampleRate, 0.42) }));
  const drone = [sa, sa * 1.5];

  return {
    period,
    sample(t) {
      const local = t % periodSec;
      let y = 0;
      for (const pluck of plucks) {
        y += takePluck(pluck.wave, local - pluck.at, sampleRate);
        y += takePluck(pluck.wave, local - pluck.at - periodSec, sampleRate) * 0.35;
      }
      y += 0.045 * Math.sin(2 * Math.PI * drone[0] * t);
      y += 0.03 * Math.sin(2 * Math.PI * drone[1] * t);
      return y;
    },
  };
}

function renderJala(sampleRate) {
  const sa = 523.25;
  const bowls = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 15 / 8, 2].map((ratio) => sa * ratio);
  const gap = 1.15;
  const periodSec = bowls.length * gap;
  const period = Math.floor(periodSec * sampleRate);

  return {
    period,
    sample(t) {
      const local = t % periodSec;
      let y = 0;
      for (let i = 0; i < bowls.length; i += 1) {
        y += bowl(bowls[i], local - i * gap);
        y += bowl(bowls[i], local - i * gap - periodSec) * 0.25;
      }
      return y;
    },
  };
}

function renderTanpura(sampleRate) {
  const sa = 130.81;
  const strings = [
    { freq: sa * 1.5, at: 0.05 },
    { freq: sa * 2, at: 1.15 },
    { freq: sa * 2, at: 2.25 },
    { freq: sa, at: 3.35 },
  ];
  const periodSec = 6.4;
  const period = Math.floor(periodSec * sampleRate);

  return {
    period,
    sample(t) {
      const local = t % periodSec;
      let y = 0;
      for (const string of strings) {
        y += tanpuraString(string.freq, local - string.at);
        y += tanpuraString(string.freq, local - string.at - periodSec) * 0.4;
      }
      return y * 0.22;
    },
  };
}

function renderNature(sampleRate) {
  const periodSec = 10;
  const period = Math.floor(periodSec * sampleRate);
  const rand = mulberry32(77);
  const pink = pinkNoise(period, rand);
  const drips = [1.2, 3.4, 6.1, 8.3];
  const birdAt = 4.6;

  return {
    period,
    sample(t) {
      const index = Math.min(pink.length - 1, Math.floor(t * sampleRate));
      let y = pink[index] * 0.22;
      const local = t % periodSec;
      for (const drip of drips) {
        y += waterDrop(local - drip);
        y += waterDrop(local - drip - periodSec) * 0.3;
      }
      y += bird(local - birdAt) + bird(local - birdAt - periodSec) * 0.2;
      return y;
    },
  };
}

function renderAmbient(sampleRate) {
  const sa = 196;
  const chord = [sa, sa * (5 / 4), sa * (3 / 2), sa * 2];
  const weights = [0.34, 0.28, 0.24, 0.1];
  const periodSec = 12;
  const period = Math.floor(periodSec * sampleRate);
  const tanpura = renderTanpura(sampleRate);

  return {
    period,
    sample(t) {
      const swell = 0.82 + 0.18 * Math.sin(2 * Math.PI * 0.06 * t);
      let y = 0;
      for (let i = 0; i < chord.length; i += 1) {
        y += weights[i] * Math.sin(2 * Math.PI * chord[i] * t);
        y += weights[i] * 0.2 * Math.sin(2 * Math.PI * chord[i] * 2 * t);
      }
      return y * swell * 0.45 + tanpura.sample(t) * 0.35;
    },
  };
}

function tanpuraString(freq, age) {
  if (age < 0 || age > 5.5) return 0;
  const env = Math.exp(-age * 0.48) * (1 - Math.exp(-age * 70));
  let y = 0;
  for (let k = 1; k <= 12; k += 1) {
    const partial = freq * k * (1 + 0.0007 * k);
    y += (1 / k) * Math.sin(2 * Math.PI * partial * age + k * 0.4);
  }
  const buzz = Math.tanh(3.1 * Math.sin(2 * Math.PI * freq * age));
  return (y * 0.18 + buzz * 0.22) * env;
}

function bowl(freq, age) {
  if (age < 0 || age > 2.4) return 0;
  const strike = Math.exp(-age * 2.1);
  const partials = [1, 2.76, 5.4, 8.9];
  const amps = [1, 0.45, 0.18, 0.07];
  let y = 0;
  for (let i = 0; i < partials.length; i += 1) {
    const decay = Math.exp(-age * (1.6 + i * 2.4));
    y += amps[i] * decay * Math.sin(2 * Math.PI * freq * partials[i] * age);
  }
  return y * strike * 0.45;
}

function waterDrop(age) {
  if (age < 0 || age > 0.45) return 0;
  const env = Math.exp(-age * 14) * Math.sin(Math.PI * Math.min(1, age / 0.02));
  return env * 0.35 * Math.sin(2 * Math.PI * (1400 - age * 1800) * age);
}

function bird(age) {
  if (age < 0 || age > 0.22) return 0;
  const env = Math.sin(Math.PI * (age / 0.22));
  const freq = 1700 + 700 * (age / 0.22);
  return env * 0.08 * Math.sin(2 * Math.PI * freq * age);
}

function karplus(freq, seconds, sampleRate, brightness) {
  const period = Math.max(2, Math.round(sampleRate / freq));
  const count = Math.floor(seconds * sampleRate);
  const line = new Float32Array(period);
  const rand = mulberry32(Math.round(freq * 10));
  for (let i = 0; i < period; i += 1) line[i] = rand() * 2 - 1;
  const out = new Float32Array(count);
  let index = 0;
  let previous = 0;
  const damp = 0.94 + brightness * 0.04;
  for (let i = 0; i < count; i += 1) {
    const sample = line[index];
    const next = (sample + previous) * 0.5 * damp;
    previous = sample;
    line[index] = next;
    const env = Math.exp(-i / (sampleRate * 1.4));
    out[i] = next * env;
    index = (index + 1) % period;
  }
  return out;
}

function takePluck(wave, age, sampleRate) {
  if (age < 0) return 0;
  const index = Math.floor(age * sampleRate);
  if (index >= wave.length) return 0;
  return wave[index] * 0.55;
}

function pinkNoise(count, rand) {
  const out = new Float32Array(count);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < count; i += 1) {
    const white = rand() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return out;
}

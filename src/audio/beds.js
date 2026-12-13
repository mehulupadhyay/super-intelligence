/** Dual-mono Indian beds. Both ears receive the identical sample.
 *  Pitch differences live only in the binaural pair, never in the bed.
 */

export function renderBed(id, sampleRate = 44100) {
  if (id === "pure") {
    return new Float32Array(sampleRate);
  }
  const builders = {
    bansuri: renderBansuri,
    murali: renderMurali,
    shehnai: renderShehnai,
    sitar: renderSitar,
    sarod: renderSarod,
    veena: renderVeena,
    santoor: renderSantoor,
    swarmandal: renderSwarmandal,
    esraj: renderEsraj,
    dilruba: renderDilruba,
    rudra: renderRudra,
    jalataranga: renderJala,
    tabla: renderTabla,
    mridangam: renderMridangam,
    manjira: renderManjira,
    tanpura: renderTanpura,
    harmonium: renderHarmonium,
    night: renderNight,
    nature: renderNature,
    rainbell: renderRainBell,
    ocean: renderOcean,
    forest: renderForest,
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

function renderMurali(sampleRate) {
  return renderWind(sampleRate, {
    sa: 349.23,
    seed: 19,
    glide: 0.06,
    vibrato: 0.004,
    vibRate: 5.4,
    envPower: 0.5,
    partials: [1, 0.12, 0.03],
    breath: 1.8,
    toneMix: 0.62,
    gain: 0.32,
    phrase: [
      ["sa", 0.7],
      ["ga", 0.55],
      ["ma", 0.6],
      ["pa", 0.9],
      ["niHigh", 0.5],
      ["saHigh", 1.1],
      ["niHigh", 0.45],
      ["pa", 0.7],
      ["ga", 0.6],
      ["sa", 1.2],
    ],
  });
}

function renderShehnai(sampleRate) {
  return renderWind(sampleRate, {
    sa: 293.66,
    seed: 23,
    glide: 0.04,
    vibrato: 0.007,
    vibRate: 5.6,
    envPower: 0.45,
    partials: [1, 0.08, 0.62, 0.05, 0.28],
    breath: 0.35,
    toneMix: 0.8,
    buzz: 1.7,
    gain: 0.34,
    phrase: [
      ["sa", 0.85],
      ["re", 0.4],
      ["ga", 0.7],
      ["ma", 0.45],
      ["pa", 1.15],
      ["dha", 0.5],
      ["niHigh", 0.55],
      ["saHigh", 1.25],
      ["pa", 0.8],
      ["ga", 0.6],
      ["sa", 1.3],
    ],
  });
}

function renderWind(sampleRate, spec) {
  const ratios = {
    ni: 15 / 16,
    sa: 1,
    re: 9 / 8,
    ga: 5 / 4,
    ma: 45 / 32,
    pa: 3 / 2,
    dha: 5 / 3,
    niHigh: 15 / 8,
    saHigh: 2,
  };
  const periodSec = spec.phrase.reduce((sum, note) => sum + note[1], 0);
  const period = Math.floor(periodSec * sampleRate);
  let elapsed = 0;
  const starts = spec.phrase.map(([name, dur]) => {
    const at = elapsed;
    elapsed += dur;
    return { freq: spec.sa * ratios[name], at, dur };
  });
  const rand = mulberry32(spec.seed);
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
      const glide = Math.min(1, into / spec.glide);
      const freq = previous.freq + (current.freq - previous.freq) * glide;
      const vibrato = into > 0.22 ? 1 + spec.vibrato * Math.sin(2 * Math.PI * spec.vibRate * t) : 1;
      const dt = Math.max(0, t - lastT) || 1 / sampleRate;
      lastT = t;
      phase += 2 * Math.PI * freq * vibrato * dt;
      const env = Math.sin(Math.PI * Math.min(1, into / current.dur)) ** spec.envPower;
      let tone = 0;
      for (let k = 0; k < spec.partials.length; k += 1) {
        tone += spec.partials[k] * Math.sin((k + 1) * phase);
      }
      if (spec.buzz) tone = Math.tanh(spec.buzz * tone);
      const white = rand() * 2 - 1;
      breath = breath * 0.97 + white * 0.03;
      return (tone * spec.toneMix + breath * spec.breath) * env * spec.gain;
    },
  };
}

function renderSarod(sampleRate) {
  const sa = 98;
  return renderPlucks(sampleRate, {
    periodSec: 9.2,
    brightness: 0.1,
    gain: 0.85,
    drone: [sa, sa * 1.5],
    hits: [
      { freq: sa, at: 0.15, hold: 3 },
      { freq: sa * (3 / 2), at: 2.5, hold: 2.8 },
      { freq: sa * 2, at: 4.9, hold: 2.6 },
      { freq: sa * (5 / 4), at: 7.1, hold: 2.2 },
    ],
  });
}

function renderSantoor(sampleRate) {
  const sa = 392;
  const scale = [1, 9 / 8, 5 / 4, 45 / 32, 3 / 2, 5 / 3, 15 / 8, 2];
  return renderPlucks(sampleRate, {
    periodSec: 6.4,
    brightness: 0.62,
    gain: 0.62,
    drone: [sa / 2],
    hits: scale.map((ratio, index) => ({
      freq: sa * ratio,
      at: 0.1 + index * 0.72,
      hold: 1.25,
    })),
  });
}

function renderSwarmandal(sampleRate) {
  const sa = 261.63;
  const scale = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8, 2, 9 / 4, 5 / 2];
  return renderPlucks(sampleRate, {
    periodSec: 5.4,
    brightness: 0.48,
    gain: 0.58,
    drone: [],
    hits: scale.map((ratio, index) => ({
      freq: sa * ratio,
      at: 0.08 + index * 0.46,
      hold: 0.7,
    })),
  });
}

function renderPlucks(sampleRate, spec) {
  const period = Math.floor(spec.periodSec * sampleRate);
  const plucks = spec.hits.map((hit) => ({
    at: hit.at,
    wave: karplus(hit.freq, hit.hold, sampleRate, spec.brightness),
  }));
  return {
    period,
    sample(t) {
      const local = t % spec.periodSec;
      let y = 0;
      for (const pluck of plucks) {
        y += takePluck(pluck.wave, local - pluck.at, sampleRate) * spec.gain;
        y += takePluck(pluck.wave, local - pluck.at - spec.periodSec, sampleRate) * spec.gain * 0.28;
      }
      for (const freq of spec.drone) {
        y += 0.04 * Math.sin(2 * Math.PI * freq * t);
      }
      return y;
    },
  };
}

function renderVeena(sampleRate) {
  return renderBow(sampleRate, {
    sa: 146.83,
    harmonics: 9,
    vibrato: 0.003,
    vibRate: 4.6,
    buzz: 2.1,
    phrase: [[1, 1.7], [9 / 8, 1.2], [5 / 4, 1.5], [3 / 2, 1.8], [1, 1.9]],
  });
}

function renderEsraj(sampleRate) {
  return renderBow(sampleRate, {
    sa: 196,
    harmonics: 7,
    vibrato: 0.008,
    vibRate: 5.2,
    buzz: 0.6,
    phrase: [[1, 1.8], [5 / 4, 1.4], [3 / 2, 2], [15 / 8, 1.1], [3 / 2, 1.3], [1, 2]],
  });
}

function renderDilruba(sampleRate) {
  return renderBow(sampleRate, {
    sa: 220,
    harmonics: 6,
    vibrato: 0.01,
    vibRate: 5.5,
    buzz: 0.4,
    phrase: [[1, 1.1], [9 / 8, 0.8], [5 / 4, 1.2], [3 / 2, 1.5], [2, 1.6], [3 / 2, 0.9], [1, 1.4]],
  });
}

function renderRudra(sampleRate) {
  return renderBow(sampleRate, {
    sa: 73.42,
    harmonics: 12,
    vibrato: 0.002,
    vibRate: 4.2,
    buzz: 2.8,
    phrase: [[1, 4.6], [3 / 2, 3.2]],
  });
}

function renderBow(sampleRate, spec) {
  const periodSec = spec.phrase.reduce((sum, note) => sum + note[1], 0);
  const period = Math.floor(periodSec * sampleRate);
  let elapsed = 0;
  const notes = spec.phrase.map(([ratio, dur]) => {
    const at = elapsed;
    elapsed += dur;
    return { freq: spec.sa * ratio, at, dur };
  });
  return {
    period,
    sample(t) {
      const local = t % periodSec;
      let y = 0;
      for (const note of notes) {
        y += bowVoice(note.freq, local - note.at, note.dur, spec);
      }
      return y * 0.22;
    },
  };
}

function bowVoice(freq, age, dur, spec) {
  if (age < 0 || age > dur) return 0;
  const env = Math.sin((Math.PI * age) / dur) ** 0.55;
  const vibrato = 1 + spec.vibrato * Math.sin(2 * Math.PI * spec.vibRate * age);
  let y = 0;
  for (let k = 1; k <= spec.harmonics; k += 1) {
    y += (1 / k) * Math.sin(2 * Math.PI * freq * k * vibrato * age);
  }
  if (spec.buzz) {
    y = y * 0.66 + Math.tanh(spec.buzz * Math.sin(2 * Math.PI * freq * age)) * 0.34;
  }
  return y * env;
}

function renderTabla(sampleRate) {
  return renderDrums(sampleRate, {
    periodSec: 5.6,
    seed: 31,
    hits: [
      { at: 0.02, freq: 72, bend: 0.5, decay: 14, life: 0.42, tone: 0.75, noise: 0.45 },
      { at: 0.72, freq: 146, bend: 0.25, decay: 16, life: 0.32, tone: 0.6, noise: 0.22 },
      { at: 1.42, freq: 146, bend: 0.25, decay: 16, life: 0.32, tone: 0.6, noise: 0.22 },
      { at: 2.12, freq: 72, bend: 0.5, decay: 14, life: 0.42, tone: 0.75, noise: 0.45 },
      { at: 2.82, freq: 286, bend: 0.15, decay: 22, life: 0.22, tone: 0.4, noise: 0.12 },
      { at: 3.52, freq: 188, bend: 0.2, decay: 18, life: 0.26, tone: 0.5, noise: 0.16 },
      { at: 4.22, freq: 146, bend: 0.25, decay: 16, life: 0.32, tone: 0.55, noise: 0.2 },
      { at: 4.92, freq: 72, bend: 0.45, decay: 14, life: 0.4, tone: 0.7, noise: 0.4 },
    ],
  });
}

function renderMridangam(sampleRate) {
  return renderDrums(sampleRate, {
    periodSec: 6.4,
    seed: 37,
    hits: [
      { at: 0.05, freq: 86, bend: 0.35, decay: 10, life: 0.55, tone: 0.85, noise: 0.2 },
      { at: 1.15, freq: 198, bend: 0.12, decay: 14, life: 0.36, tone: 0.55, noise: 0.12 },
      { at: 2.05, freq: 86, bend: 0.35, decay: 10, life: 0.55, tone: 0.8, noise: 0.18 },
      { at: 3.15, freq: 172, bend: 0.18, decay: 12, life: 0.4, tone: 0.6, noise: 0.14 },
      { at: 4.25, freq: 86, bend: 0.4, decay: 9, life: 0.6, tone: 0.9, noise: 0.22 },
      { at: 5.35, freq: 210, bend: 0.1, decay: 15, life: 0.3, tone: 0.45, noise: 0.1 },
    ],
  });
}

function renderDrums(sampleRate, spec) {
  const period = Math.floor(spec.periodSec * sampleRate);
  const rand = mulberry32(spec.seed);
  let noise = 0;
  return {
    period,
    sample(t) {
      const local = t % spec.periodSec;
      const white = rand() * 2 - 1;
      noise = noise * 0.55 + white * 0.45;
      let y = 0;
      for (const hit of spec.hits) {
        y += drumHit(local - hit.at, hit, noise);
        y += drumHit(local - hit.at - spec.periodSec, hit, noise) * 0.25;
      }
      return y;
    },
  };
}

function drumHit(age, hit, noise) {
  if (age < 0 || age > hit.life) return 0;
  const env = Math.exp(-age * hit.decay) * (1 - Math.exp(-age * 280));
  const pitch = hit.freq * (1 + hit.bend * Math.exp(-age * 28));
  const tone = Math.sin(2 * Math.PI * pitch * age);
  const click = age < 0.01 ? noise * (1 - age / 0.01) : 0;
  return (tone * hit.tone + click * hit.noise) * env;
}

function renderManjira(sampleRate) {
  const pairs = [0.15, 1.7, 3.25, 4.8];
  const periodSec = 6.3;
  const period = Math.floor(periodSec * sampleRate);
  return {
    period,
    sample(t) {
      const local = t % periodSec;
      let y = 0;
      for (const at of pairs) {
        y += cymbal(local - at) + cymbal(local - at - 0.16) * 0.8;
        y += cymbal(local - at - periodSec) * 0.2;
      }
      return y;
    },
  };
}

function cymbal(age) {
  if (age < 0 || age > 0.55) return 0;
  const env = Math.exp(-age * 7) * (1 - Math.exp(-age * 200));
  const partials = [1, 2.37, 3.86, 5.2, 7.4];
  let y = 0;
  for (let i = 0; i < partials.length; i += 1) {
    y += (1 / (i + 1)) * Math.sin(2 * Math.PI * 1680 * partials[i] * age);
  }
  return y * env * 0.18;
}

function renderHarmonium(sampleRate) {
  const sa = 174.61;
  const chord = [1, 5 / 4, 3 / 2, 15 / 8].map((ratio) => sa * ratio);
  const periodSec = 8;
  const period = Math.floor(periodSec * sampleRate);
  return {
    period,
    sample(t) {
      const bellows = 0.8 + 0.2 * Math.sin(2 * Math.PI * 0.28 * t);
      let y = 0;
      for (let i = 0; i < chord.length; i += 1) {
        const freq = chord[i];
        y += (0.42 - i * 0.06) * Math.tanh(1.35 * Math.sin(2 * Math.PI * freq * t));
      }
      return y * bellows * 0.3;
    },
  };
}

function renderNight(sampleRate) {
  const sa = 110;
  const chord = [1, 5 / 4, 3 / 2, 2].map((ratio) => sa * ratio);
  const weights = [0.36, 0.26, 0.22, 0.12];
  const periodSec = 10;
  const period = Math.floor(periodSec * sampleRate);
  return {
    period,
    sample(t) {
      const swell = 0.84 + 0.16 * Math.sin(2 * Math.PI * 0.04 * t);
      let y = 0;
      for (let i = 0; i < chord.length; i += 1) {
        y += weights[i] * Math.sin(2 * Math.PI * chord[i] * t);
        y += weights[i] * 0.08 * Math.sin(2 * Math.PI * chord[i] * 2 * t);
      }
      return y * swell * 0.4;
    },
  };
}

function renderRainBell(sampleRate) {
  const periodSec = 9;
  const period = Math.floor(periodSec * sampleRate);
  const rand = mulberry32(91);
  const pink = pinkNoise(period, rand);
  const drops = [0.6, 2.2, 3.1, 5.4, 7.7];
  return {
    period,
    sample(t) {
      const index = Math.min(pink.length - 1, Math.floor(t * sampleRate));
      const local = t % periodSec;
      let y = pink[index] * 0.28;
      for (const drop of drops) {
        y += waterDrop(local - drop);
      }
      y += bowl(196, local - 4.2) * 0.7;
      y += bowl(196, local - 4.2 - periodSec) * 0.25;
      return y;
    },
  };
}

function renderOcean(sampleRate) {
  const periodSec = 12;
  const period = Math.floor(periodSec * sampleRate);
  const pink = pinkNoise(period, mulberry32(101));
  return {
    period,
    sample(t) {
      const index = Math.min(pink.length - 1, Math.floor(t * sampleRate));
      const shore = 0.62 + 0.38 * Math.sin(2 * Math.PI * 0.07 * t) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 0.013 * t));
      return pink[index] * shore;
    },
  };
}

function renderForest(sampleRate) {
  const periodSec = 11;
  const period = Math.floor(periodSec * sampleRate);
  const pink = pinkNoise(period, mulberry32(113));
  return {
    period,
    sample(t) {
      const index = Math.min(pink.length - 1, Math.floor(t * sampleRate));
      const local = t % periodSec;
      let y = pink[index] * 0.16;
      y += owl(local - 3.2) + owl(local - 3.2 - periodSec) * 0.3;
      y += owl(local - 7.4) * 0.7;
      return y;
    },
  };
}

function owl(age) {
  if (age < 0 || age > 0.7) return 0;
  const env = Math.sin(Math.PI * Math.min(1, age / 0.7));
  const freq = age < 0.32 ? 420 : 310;
  return env * 0.2 * Math.sin(2 * Math.PI * freq * age);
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

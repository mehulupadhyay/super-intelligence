import { assertSession, BEDS, IMPORTED_BED_ID } from "./plan.js";
import { renderBed } from "./beds.js";
import { decodeInstrumental } from "./import.js";
import { resampleLinear } from "./resample.js";
import { noiseGainValue, rms, sameInBothEars, toneGainValue, toneRatio } from "./tones.js";
import { playSession } from "./graph.js";

const MUSIC_MAX = 0.82;
const ATTACK = 0.22;

const bedCache = new Map();
const fileCache = new Map();

export function warmBeds(sampleRate) {
  for (const bed of BEDS) {
    if (bed.file || bed.id === "pure") continue;
    bedBuffer(bed.id, sampleRate);
  }
}

function bedBuffer(id, sampleRate) {
  const key = `${id}:${sampleRate}`;
  let samples = bedCache.get(key);
  if (!samples) {
    samples = renderBed(id, sampleRate);
    bedCache.set(key, samples);
  }
  return samples;
}

/** Live session. Both ears hear the music. A pure tone in each ear carries the beat. */
export class SessionEngine {
  constructor() {
    this.ctx = null;
    this.onEnd = null;
    this.reason = null;
    this.generation = 0;
  }

  get running() {
    return Boolean(this.ctx);
  }

  async start({
    goalId,
    beatHz,
    durationSec,
    bedId,
    bedLevel,
    toneDb,
    notch,
    noise,
    comparison,
    date,
    onEnd,
    imported,
  }) {
    if (this.ctx) {
      throw new Error("A session is already playing.");
    }
    const session = assertSession({ goalId, beatHz, durationSec, bedId, date, comparison });
    const usingImport = session.bedId === IMPORTED_BED_ID;
    if (usingImport && !imported?.left?.length) {
      throw new Error("Choose an instrumental track before you start.");
    }
    const bed = BEDS.find((item) => item.id === session.bedId);
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx({ latencyHint: "interactive" });
    const resumePromise = ctx.resume();
    const generation = this.generation + 1;
    this.generation = generation;
    this.ctx = ctx;
    this.onEnd = onEnd;
    this.reason = null;
    this.stopping = false;

    try {
      const music = session.bedId === "pure" ? null : await loadMusic(ctx, session, bed, imported);
      await resumePromise;
      if (generation !== this.generation || !this.ctx) {
        const cancelled = new Error("The session was stopped.");
        cancelled.code = "CANCELLED";
        throw cancelled;
      }
      const useNotch = Boolean(notch) && Boolean(music);
      const useNoise = Boolean(noise) && session.goal.noise && !session.plan.comparison;
      const musicGainValue = level(bedLevel, MUSIC_MAX);
      const musicRms = music ? (rms(music.left) + rms(music.right)) / 2 : 0;
      this.musicRms = musicRms;
      this.toneDb = toneDb;
      this.bedMax = MUSIC_MAX;
      const toneAmp = toneGainValue({ musicRms, musicGain: musicGainValue, toneDb });
      const nodes = playSession(ctx, music, session.plan, {
        notch: useNotch,
        noise: useNoise,
        musicGainValue,
        toneAmp,
        noiseAmp: useNoise ? noiseGainValue({ musicRms, musicGain: musicGainValue }) : 0,
        toneEnvelope: music ? toneRatio(music.left, ctx.sampleRate) : null,
      });
      this.musicGains = nodes.musicGains;
      this.toneGains = nodes.toneGains;
      this.toneScale = nodes.toneScale;
      this.noiseGain = nodes.noiseGain;
      this.master = nodes.master;
      this.nodes = nodes;
      this.startedAt = ctx.currentTime;
      this.durationSec = session.durationSec;
      const hold = Math.max(ATTACK, session.durationSec - 0.4);
      this.timer = window.setTimeout(() => this.stop("complete"), hold * 1000);
      return session;
    } catch (error) {
      if (generation === this.generation) {
        this.ctx = null;
        try { await ctx.close(); } catch { /* already closed */ }
      }
      throw error;
    }
  }

  setTone() {}

  setBedLevel(bedLevel) {
    if (!this.musicGains?.length || !this.ctx || this.stopping) return;
    const target = level(bedLevel, this.bedMax || MUSIC_MAX);
    for (const gainNode of this.musicGains) this.ramp(gainNode, target);
    applyToneGains(this, target);
  }

  setToneDb(toneDb) {
    this.toneDb = toneDb;
    if (!this.ctx || this.stopping) return;
    applyToneGains(this);
  }

  ramp(gainNode, value) {
    if (!gainNode || !this.ctx || this.stopping) return;
    const time = this.ctx.currentTime;
    gainNode.gain.cancelScheduledValues(time);
    gainNode.gain.setValueAtTime(gainNode.gain.value, time);
    gainNode.gain.linearRampToValueAtTime(value, time + 0.08);
  }

  stop(reason = "stopped") {
    if (!this.ctx) return;
    const immediate = reason === "stopped" || reason === "night";
    if (this.stopping && !immediate) return;
    this.stopping = true;
    this.reason = reason;
    this.generation += 1;
    window.clearTimeout(this.timer);
    if (immediate) {
      this.silenceNow();
      return;
    }
    const ctx = this.ctx;
    const gain = this.master;
    try {
      const time = ctx.currentTime;
      gain.gain.cancelScheduledValues(time);
      gain.gain.setValueAtTime(gain.gain.value, time);
      gain.gain.linearRampToValueAtTime(0, time + 0.35);
    } catch {
      this.silenceNow();
      return;
    }
    window.setTimeout(() => this.silenceNow(), 380);
  }

  silenceNow() {
    const ctx = this.ctx;
    if (!ctx) return;
    const finish = this.onEnd;
    const reason = this.reason || "stopped";
    this.onEnd = null;
    this.ctx = null;
    try { this.master.gain.value = 0; } catch { /* node already gone */ }
    for (const node of this.nodes?.sources || []) {
      try { node.stop(); } catch { /* already stopped */ }
    }
    ctx.close();
    this.nodes = null;
    this.musicGains = null;
    this.master = null;
    this.toneGains = null;
    this.toneScale = null;
    this.noiseGain = null;
    this.stopping = false;
    finish?.(reason);
  }
}

function applyToneGains(engine, musicGain) {
  const gain = musicGain ?? engine.musicGains?.[0]?.gain.value ?? 0;
  const tone = toneGainValue({ musicRms: engine.musicRms, musicGain: gain, toneDb: engine.toneDb });
  if (engine.toneScale) engine.toneScale.gain.value = tone;
  else for (const node of engine.toneGains || []) node.gain.value = tone;
  if (engine.noiseGain) {
    engine.noiseGain.gain.value = noiseGainValue({ musicRms: engine.musicRms, musicGain: gain });
  }
}

async function loadMusic(ctx, session, bed, imported) {
  if (session.bedId === IMPORTED_BED_ID) {
    return sameInBothEars(
      resampleLinear(imported.left, imported.sampleRate, ctx.sampleRate),
      resampleLinear(imported.right || imported.left, imported.sampleRate, ctx.sampleRate),
    );
  }
  if (bed?.file) {
    const decoded = await loadRecording(bed.file, ctx.sampleRate);
    return sameInBothEars(decoded.left, decoded.right);
  }
  const mono = bedBuffer(session.bedId, ctx.sampleRate);
  return sameInBothEars(mono, mono);
}

async function loadRecording(file, sampleRate) {
  let decoded = fileCache.get(file);
  if (!decoded) {
    const response = await fetch(file);
    if (!response.ok) throw new Error("That recording could not be loaded.");
    decoded = await decodeInstrumental(await response.arrayBuffer());
    fileCache.set(file, decoded);
  }
  return {
    left: resampleLinear(decoded.left, decoded.sampleRate, sampleRate),
    right: resampleLinear(decoded.right, decoded.sampleRate, sampleRate),
  };
}

function level(value, max) {
  const amount = Math.min(1, Math.max(0, Number(value) || 0));
  return amount * max;
}

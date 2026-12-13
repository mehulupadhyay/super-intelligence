import { assertSession } from "./plan.js";
import { renderBed } from "./beds.js";

const TONE_MAX = 0.08;
const BED_MAX = 0.18;
const FADE_IN = 5;
const FADE_OUT = 6;

const bedCache = new Map();

export function warmBeds(sampleRate) {
  for (const id of ["bansuri", "sitar", "jalataranga", "tanpura", "nature", "ambient"]) {
    bedBuffer(id, sampleRate);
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

/** Live session. The beat is two sine oscillators, one per ear. */
export class SessionEngine {
  constructor() {
    this.ctx = null;
    this.onEnd = null;
    this.reason = null;
  }

  get running() {
    return Boolean(this.ctx);
  }

  async start({ goalId, beatHz, durationSec, bedId, tone, bedLevel, date, onEnd }) {
    if (this.ctx) {
      throw new Error("A session is already playing.");
    }
    const session = assertSession({ goalId, beatHz, durationSec, bedId, date });
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx({ latencyHint: "interactive" });
    const resumePromise = ctx.resume();

    const plan = session.plan;
    const merger = ctx.createChannelMerger(2);
    const oscL = ctx.createOscillator();
    const oscR = ctx.createOscillator();
    oscL.type = "sine";
    oscR.type = "sine";
    oscL.frequency.value = plan.leftHz;
    oscR.frequency.value = plan.rightHz;
    const gainL = ctx.createGain();
    const gainR = ctx.createGain();
    gainL.gain.value = 1;
    gainR.gain.value = 1;
    oscL.connect(gainL);
    oscR.connect(gainR);
    gainL.connect(merger, 0, 0);
    gainR.connect(merger, 0, 1);

    const toneGain = ctx.createGain();
    merger.connect(toneGain);

    const bedGain = ctx.createGain();
    let bedSource = null;
    if (bedId !== "pure") {
      const samples = bedBuffer(bedId, ctx.sampleRate);
      const buffer = ctx.createBuffer(2, samples.length, ctx.sampleRate);
      buffer.copyToChannel(samples, 0);
      buffer.copyToChannel(samples, 1);
      bedSource = ctx.createBufferSource();
      bedSource.buffer = buffer;
      bedSource.loop = true;
      bedSource.connect(bedGain);
      bedSource.start();
    }

    const master = ctx.createGain();
    master.gain.value = 1;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 8;
    compressor.ratio.value = 6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;
    toneGain.connect(master);
    bedGain.connect(master);
    master.connect(compressor);
    compressor.connect(ctx.destination);

    const now = ctx.currentTime;
    toneGain.gain.setValueAtTime(0, now);
    toneGain.gain.linearRampToValueAtTime(level(tone, TONE_MAX), now + FADE_IN);
    bedGain.gain.setValueAtTime(0, now);
    bedGain.gain.linearRampToValueAtTime(bedId === "pure" ? 0 : level(bedLevel, BED_MAX), now + FADE_IN);

    oscL.start(now);
    oscR.start(now);

    this.ctx = ctx;
    this.oscL = oscL;
    this.oscR = oscR;
    this.bedSource = bedSource;
    this.toneGain = toneGain;
    this.bedGain = bedGain;
    this.onEnd = onEnd;
    this.reason = null;
    this.stopping = false;
    this.plan = plan;
    this.startedAt = now;
    this.durationSec = session.durationSec;
    const fadeAt = Math.max(FADE_IN, session.durationSec - FADE_OUT);
    this.timer = window.setTimeout(() => this.stop("complete"), fadeAt * 1000);
    await resumePromise;
    return session;
  }

  setTone(tone) {
    this.ramp(this.toneGain, level(tone, TONE_MAX));
  }

  setBedLevel(bedLevel) {
    this.ramp(this.bedGain, level(bedLevel, BED_MAX));
  }

  ramp(gainNode, value) {
    if (!gainNode || !this.ctx || this.stopping) return;
    const time = this.ctx.currentTime;
    gainNode.gain.cancelScheduledValues(time);
    gainNode.gain.setValueAtTime(gainNode.gain.value, time);
    gainNode.gain.linearRampToValueAtTime(value, time + 0.08);
  }

  stop(reason = "stopped") {
    if (!this.ctx || this.stopping) return;
    this.stopping = true;
    this.reason = reason;
    window.clearTimeout(this.timer);
    const ctx = this.ctx;
    const t = ctx.currentTime;
    rampDown(this.toneGain, t, FADE_OUT);
    rampDown(this.bedGain, t, FADE_OUT);
    const finish = this.onEnd;
    this.onEnd = null;
    window.setTimeout(() => {
      try {
        this.oscL.stop();
        this.oscR.stop();
        this.bedSource?.stop();
      } catch {
        /* already stopped */
      }
      ctx.close();
      this.ctx = null;
      this.stopping = false;
      finish?.(reason);
    }, FADE_OUT * 1000 + 40);
  }
}

function level(value, max) {
  const amount = Math.min(1, Math.max(0, Number(value) || 0));
  return amount * max;
}

function rampDown(gainNode, time, seconds) {
  if (!gainNode) return;
  const gain = gainNode.gain;
  gain.cancelScheduledValues(time);
  gain.setValueAtTime(gain.value, time);
  gain.linearRampToValueAtTime(0, time + seconds);
}


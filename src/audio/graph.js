import { NOTCH_DB, notchQ, rms } from "./tones.js";

/** Two mono chains, one per ear. Nothing in this graph is stereo until the merger,
 *  so a channel mix cannot drop the right ear or fold the tones together.
 */

export function playSession(ctx, music, plan, {
  notch = false,
  noise = false,
  musicGainValue = 1,
  toneAmp = 0,
  noiseAmp = 0,
  attackSec = 0.22,
  toneEnvelope = null,
} = {}) {
  const merger = ctx.createChannelMerger(2);
  const master = ctx.createGain();
  holdStereo(master);
  merger.connect(master);
  holdStereo(ctx.destination);
  master.connect(ctx.destination);

  const now = ctx.currentTime;
  if (attackSec > 0) {
    master.gain.setValueAtTime(0.35, now);
    master.gain.linearRampToValueAtTime(1, now + attackSec);
  } else {
    master.gain.value = 1;
  }

  const sources = [];
  const musicGains = [];
  if (music) {
    const length = Math.min(music.left.length, music.right.length);
    const leftEar = connectEar(ctx, music.left.subarray(0, length), {
      now,
      gainValue: musicGainValue,
      notch,
      carrierHz: plan.carrierHz,
      beatHz: plan.beatHz,
    });
    const rightEar = connectEar(ctx, music.right.subarray(0, length), {
      now,
      gainValue: musicGainValue,
      notch,
      carrierHz: plan.carrierHz,
      beatHz: plan.beatHz,
    });
    leftEar.gain.connect(merger, 0, 0);
    rightEar.gain.connect(merger, 0, 1);
    sources.push(leftEar.source, rightEar.source);
    musicGains.push(leftEar.gain, rightEar.gain);
  }

  const useEnvelope = toneEnvelope && music;
  const leftTone = connectTone(ctx, plan.leftHz, useEnvelope ? 0 : toneAmp, now);
  const rightTone = connectTone(ctx, plan.rightHz, useEnvelope ? 0 : toneAmp, now);
  leftTone.gain.connect(merger, 0, 0);
  rightTone.gain.connect(merger, 0, 1);
  sources.push(leftTone.osc, rightTone.osc);
  let toneScale = null;
  if (useEnvelope) {
    toneScale = ctx.createGain();
    toneScale.gain.value = toneAmp;
    const envelope = bufferSource(ctx, toneEnvelope, now);
    envelope.connect(toneScale);
    toneScale.connect(leftTone.gain.gain);
    toneScale.connect(rightTone.gain.gain);
    sources.push(envelope);
  }

  let noiseGain = null;
  if (noise) {
    noiseGain = ctx.createGain();
    noiseGain.gain.value = noiseAmp;
    const noiseSource = bufferSource(ctx, unitNoise(ctx.sampleRate * 2), now);
    noiseSource.connect(noiseGain);
    noiseGain.connect(merger, 0, 0);
    noiseGain.connect(merger, 0, 1);
    sources.push(noiseSource);
  }

  return {
    master,
    musicGains,
    toneGains: [leftTone.gain, rightTone.gain],
    toneScale,
    noiseGain,
    sources,
  };
}

function connectEar(ctx, samples, { now, gainValue, notch, carrierHz, beatHz }) {
  const source = bufferSource(ctx, samples, now);
  const gain = ctx.createGain();
  gain.gain.value = gainValue;
  if (notch) {
    const filter = ctx.createBiquadFilter();
    filter.type = "peaking";
    filter.frequency.value = carrierHz;
    filter.Q.value = notchQ(carrierHz, beatHz);
    filter.gain.value = NOTCH_DB;
    source.connect(filter);
    filter.connect(gain);
  } else {
    source.connect(gain);
  }
  return { source, gain };
}

function connectTone(ctx, frequency, amplitude, when) {
  const osc = ctx.createOscillator();
  osc.type = "sine";
  osc.frequency.value = frequency;
  const gain = ctx.createGain();
  gain.gain.value = amplitude;
  osc.connect(gain);
  osc.start(when);
  return { osc, gain };
}

function bufferSource(ctx, samples, when) {
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.getChannelData(0).set(samples);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start(when);
  return source;
}

function holdStereo(node) {
  try {
    node.channelCountMode = "explicit";
    node.channelCount = 2;
    node.channelInterpretation = "discrete";
  } catch {
    /* Offline destinations fix the channel count at construction. */
  }
}

function unitNoise(length) {
  let state = 1;
  const data = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    state = (1664525 * state + 1013904223) >>> 0;
    data[i] = (state / 4294967296) * 2 - 1;
  }
  const measured = rms(data) || 1;
  const scale = 1 / measured;
  for (let i = 0; i < length; i += 1) data[i] *= scale;
  return data;
}

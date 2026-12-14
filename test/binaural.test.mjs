import assert from "node:assert/strict";
import test from "node:test";
import { BEDS, GOALS, assertSession, binauralPlan, isWindingDownHour, renderBinaural } from "../src/audio/plan.js";
import { duplicateMono, renderBed } from "../src/audio/beds.js";
import { seamlessLoop } from "../src/audio/loop.js";
import { rms, sameInBothEars, toneGainValue, toneRatio } from "../src/audio/tones.js";

const day = new Date(2026, 11, 13, 10, 0, 0);
const night = new Date(2026, 11, 13, 22, 30, 0);
const beforeDawn = new Date(2026, 11, 13, 5, 30, 0);
const morning = new Date(2026, 11, 13, 6, 0, 0);

test("40 Hz gamma is 320 Hz in the left ear and 360 Hz in the right", () => {
  const plan = binauralPlan(40, 340);
  assert.deepEqual(plan, {
    beatHz: 40,
    carrierHz: 340,
    leftHz: 320,
    rightHz: 360,
    comparison: false,
  });
});

test("15 Hz beta is 242.5 Hz in the left ear and 257.5 Hz in the right", () => {
  const plan = binauralPlan(15, 250);
  assert.equal(plan.leftHz, 242.5);
  assert.equal(plan.rightHz, 257.5);
  assert.equal(plan.rightHz - plan.leftHz, 15);
});

test("every goal stays inside its published range", () => {
  for (const goal of GOALS) {
    assert.ok(goal.defaultBeat >= goal.beatMin && goal.defaultBeat <= goal.beatMax);
    assert.ok(goal.carrierHz >= 200 && goal.carrierHz <= 400);
    const session = assertSession({
      goalId: goal.id,
      beatHz: goal.defaultBeat,
      durationSec: 25 * 60,
      bedId: "tanpura",
      date: goal.nightBlocked ? day : night,
    });
    assert.equal(session.plan.beatHz, goal.defaultBeat);
    assert.equal(session.plan.carrierHz, goal.carrierHz);
    assert.equal(session.plan.rightHz - session.plan.leftHz, goal.defaultBeat);
  }
});

test("gamma and beta are refused late at night", () => {
  assert.equal(isWindingDownHour(night), true);
  assert.equal(isWindingDownHour(beforeDawn), true);
  assert.equal(isWindingDownHour(morning), false);
  assert.equal(isWindingDownHour(day), false);
  for (const when of [night, beforeDawn]) {
    for (const goalId of ["gamma", "beta"]) {
      assert.throws(
        () => assertSession({ goalId, beatHz: goalId === "gamma" ? 40 : 16, durationSec: 15 * 60, bedId: "pure", date: when }),
        (error) => error.code === "NIGHT_BLOCK",
      );
    }
  }
  const creative = assertSession({ goalId: "alpha", beatHz: 10, durationSec: 15 * 60, bedId: "bansuri", date: night });
  assert.equal(creative.plan.beatHz, 10);
});

test("duration and beat cannot leave the safe window", () => {
  assert.throws(() => assertSession({ goalId: "beta", beatHz: 13, durationSec: 20 * 60, bedId: "pure", date: day }));
  assert.throws(() => assertSession({ goalId: "beta", beatHz: 21, durationSec: 20 * 60, bedId: "pure", date: day }));
  assert.throws(() => assertSession({ goalId: "gamma", beatHz: 39, durationSec: 20 * 60, bedId: "pure", date: day }));
  assert.throws(() => assertSession({ goalId: "alpha", beatHz: 10, durationSec: 14 * 60, bedId: "pure", date: day }));
  assert.throws(() => assertSession({ goalId: "alpha", beatHz: 10, durationSec: 31 * 60, bedId: "pure", date: day }));
  assert.throws(() => binauralPlan(4, 250));
  assert.throws(() => binauralPlan(41, 250));
});

test("a comparison tone is allowed at night and is the same in both ears", () => {
  const session = assertSession({
    goalId: "gamma",
    beatHz: 40,
    durationSec: 15 * 60,
    bedId: "pure",
    date: night,
    comparison: true,
  });
  assert.equal(session.plan.comparison, true);
  assert.equal(session.plan.leftHz, 340);
  assert.equal(session.plan.rightHz, 340);
  assert.equal(session.plan.beatHz, 0);
});

test("rendered sines stay in their own ear and pulse at the beat rate", () => {
  const { left, right, leftHz, rightHz, beatHz } = renderBinaural({
    goalId: "beta",
    beatHz: 15,
    seconds: 3,
    sampleRate: 44100,
  });
  assert.equal(leftHz, 242.5);
  assert.equal(rightHz, 257.5);
  assert.equal(rightHz - leftHz, 15);
  const leftOwn = goertzel(left, 44100, leftHz);
  const leftLeak = goertzel(left, 44100, rightHz);
  const rightOwn = goertzel(right, 44100, rightHz);
  const rightLeak = goertzel(right, 44100, leftHz);
  assert.ok(leftOwn > leftLeak * 40, `left leak ratio ${leftOwn / leftLeak}`);
  assert.ok(rightOwn > rightLeak * 40, `right leak ratio ${rightOwn / rightLeak}`);

  const env = envelope(left, right, 44100);
  const atBeat = goertzel(env, 44100, beatHz);
  const atWrong = goertzel(env, 44100, 8);
  assert.ok(atBeat > atWrong * 8, `beat ratio ${atBeat / atWrong}`);
});

test("an imported track is a session and still obeys the night rule", () => {
  const session = assertSession({
    goalId: "gamma",
    beatHz: 40,
    durationSec: 25 * 60,
    bedId: "imported",
    date: day,
  });
  assert.equal(session.bedId, "imported");
  assert.equal(session.plan.beatHz, 40);
  assert.throws(
    () => assertSession({ goalId: "gamma", beatHz: 40, durationSec: 25 * 60, bedId: "imported", date: night }),
    (error) => error.code === "NIGHT_BLOCK",
  );
  assert.throws(() => assertSession({ goalId: "alpha", beatHz: 10, durationSec: 20 * 60, bedId: "missing", date: day }));
});

test("the music stays in both ears and the tones sit 16 dB under it", () => {
  const sampleRate = 44100;
  const seconds = 3;
  const count = sampleRate * seconds;
  const music = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const t = i / sampleRate;
    music[i] = 0.25 * Math.sin(2 * Math.PI * 200 * t) + 0.25 * Math.sin(2 * Math.PI * 500 * t);
  }
  const plan = binauralPlan(15, 250);
  const amplitude = toneGainValue({ musicRms: rms(music), musicGain: 1, toneDb: -16 });
  const left = new Float32Array(count);
  const right = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const t = i / sampleRate;
    left[i] = music[i] + amplitude * Math.sin(2 * Math.PI * plan.leftHz * t);
    right[i] = music[i] + amplitude * Math.sin(2 * Math.PI * plan.rightHz * t);
  }
  for (let i = 0; i < count; i += 1) {
    const toneL = amplitude * Math.sin(2 * Math.PI * plan.leftHz * (i / sampleRate));
    const toneR = amplitude * Math.sin(2 * Math.PI * plan.rightHz * (i / sampleRate));
    assert.ok(Math.abs(left[i] - toneL - music[i]) < 1e-6);
    assert.ok(Math.abs(right[i] - toneR - music[i]) < 1e-6);
  }
  assert.ok(goertzel(left, sampleRate, 200) > goertzel(left, sampleRate, plan.leftHz) * 4);
  assert.ok(goertzel(right, sampleRate, 200) > goertzel(right, sampleRate, plan.rightHz) * 4);
  assert.ok(goertzel(left, sampleRate, plan.leftHz) > goertzel(left, sampleRate, plan.rightHz) * 40);
  assert.ok(goertzel(right, sampleRate, plan.rightHz) > goertzel(right, sampleRate, plan.leftHz) * 40);
  const toneRms = rms(left.map((sample, i) => sample - music[i]));
  const ratioDb = 20 * Math.log10(toneRms / rms(music));
  assert.ok(Math.abs(ratioDb - (-16)) < 0.2, `tone level ${ratioDb}`);
});

test("a short loop joins on the next sample instead of fading to silence", () => {
  const sampleRate = 1000;
  const data = new Float32Array(sampleRate);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.sin((2 * Math.PI * 5 * i) / sampleRate);
  const fade = Math.min(Math.floor(sampleRate * 0.45), Math.floor(data.length / 3));
  const out = seamlessLoop(data, sampleRate);
  assert.ok(Math.abs(out[0] - data[data.length - fade]) < 1e-6);
  assert.ok(Math.abs(out[out.length - 1] - data[data.length - fade - 1]) < 1e-6);
  assert.ok(Math.abs(out[0]) > 0.2 || Math.abs(out[out.length - 1]) > 0.2);
});

test("a quiet opening keeps the tone down and a steady passage does not", () => {
  const sampleRate = 1000;
  const seconds = 6;
  const shaped = new Float32Array(sampleRate * seconds);
  for (let i = 0; i < shaped.length; i += 1) {
    const t = i / sampleRate;
    const level = t > 2 && t < 4 ? 0.5 : 0.01;
    shaped[i] = level * Math.sin((2 * Math.PI * 40 * i) / sampleRate);
  }
  const followed = toneRatio(shaped, sampleRate);
  const early = mean(followed, 0, Math.floor(sampleRate * 0.8));
  const middle = mean(followed, Math.floor(sampleRate * 2.5), Math.floor(sampleRate * 3.5));
  assert.ok(middle > 0.4, `loud middle ${middle}`);
  assert.ok(early < middle * 0.5, `quiet opening ${early} against ${middle}`);

  const steady = new Float32Array(sampleRate * 2);
  for (let i = 0; i < steady.length; i += 1) {
    steady[i] = 0.4 * Math.sin((2 * Math.PI * 30 * i) / sampleRate);
  }
  const flat = toneRatio(steady, sampleRate);
  let lowest = 1;
  for (let i = 0; i < flat.length; i += 1) lowest = Math.min(lowest, flat[i]);
  assert.ok(lowest > 0.8, `steady ratio dipped to ${lowest}`);
});

test("both ears receive one averaged mix", () => {
  const left = Float32Array.of(0.2, -0.4, 0.6);
  const right = Float32Array.of(0.8, 0.0, -0.2);
  const mix = sameInBothEars(left, right);
  assert.equal(mix.left, mix.right);
  const expected = [0.5, -0.2, 0.2];
  for (let i = 0; i < expected.length; i += 1) {
    assert.ok(Math.abs(mix.left[i] - expected[i]) < 1e-6, `${mix.left[i]} vs ${expected[i]}`);
  }
  const solo = sameInBothEars(left);
  assert.equal(solo.left, solo.right);
  for (let i = 0; i < left.length; i += 1) {
    assert.ok(Math.abs(solo.left[i] - left[i]) < 1e-6);
  }
});

test("instrument beds are finite, loop cleanly, and are identical in both ears", () => {
  const recordings = BEDS.filter((bed) => bed.file);
  assert.ok(recordings.length >= 4 && recordings.length <= 6);
  for (const bed of recordings) {
    assert.ok(bed.credit && bed.creditUrl && bed.trackTitle, bed.id);
  }
  assert.ok(BEDS.length >= 20, `catalog has ${BEDS.length}`);
  assert.equal(new Set(BEDS.map((bed) => bed.id)).size, BEDS.length);
  for (const bed of BEDS) {
    if (bed.file) continue;
    const mono = renderBed(bed.id, 22050);
    const { left, right } = duplicateMono(mono);
    assert.equal(left.length, right.length);
    let peak = 0;
    let energy = 0;
    for (let i = 0; i < left.length; i += 1) {
      assert.equal(left[i], right[i]);
      assert.ok(Number.isFinite(left[i]));
      peak = Math.max(peak, Math.abs(left[i]));
      energy += left[i] * left[i];
    }
    if (bed.id === "pure") {
      assert.equal(peak, 0);
      continue;
    }
    const rms = Math.sqrt(energy / left.length);
    assert.ok(peak <= 0.91, `${bed.id} peak ${peak}`);
    assert.ok(peak > 0.4, `${bed.id} peak ${peak}`);
    assert.ok(rms > 0.02, `${bed.id} rms ${rms}`);
  }
});

function mean(samples, start, end) {
  let total = 0;
  for (let i = start; i < end; i += 1) total += samples[i];
  return total / (end - start);
}

function goertzel(samples, sampleRate, freq) {
  const k = Math.round((freq * samples.length) / sampleRate);
  const coeff = 2 * Math.cos((2 * Math.PI * k) / samples.length);
  let s1 = 0;
  let s2 = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const s0 = samples[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return s1 * s1 + s2 * s2 - coeff * s1 * s2;
}

function envelope(left, right, sampleRate) {
  const out = new Float32Array(left.length);
  let follower = 0;
  const retain = Math.exp(-1 / (sampleRate * 0.006));
  for (let i = 0; i < left.length; i += 1) {
    follower = retain * follower + (1 - retain) * Math.abs(left[i] + right[i]);
    out[i] = follower;
  }
  let mean = 0;
  for (let i = 0; i < out.length; i += 1) mean += out[i];
  mean /= out.length;
  for (let i = 0; i < out.length; i += 1) out[i] -= mean;
  return out;
}

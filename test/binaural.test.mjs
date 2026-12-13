import assert from "node:assert/strict";
import test from "node:test";
import { BEDS, GOALS, assertSession, binauralPlan, isWindingDownHour, renderBinaural } from "../src/audio/plan.js";
import { duplicateMono, renderBed } from "../src/audio/beds.js";
import { binauralizeTrack } from "../src/audio/shift.js";

const day = new Date(2026, 11, 13, 10, 0, 0);
const night = new Date(2026, 11, 13, 22, 30, 0);
const beforeDawn = new Date(2026, 11, 13, 5, 30, 0);
const morning = new Date(2026, 11, 13, 6, 0, 0);

test("40 Hz gamma is a 200 Hz tone in the left ear and 240 Hz in the right", () => {
  const plan = binauralPlan(40);
  assert.deepEqual(plan, { carrierHz: 200, leftHz: 200, rightHz: 240, beatHz: 40 });
});

test("every goal stays inside its published range", () => {
  for (const goal of GOALS) {
    assert.ok(goal.defaultBeat >= goal.beatMin && goal.defaultBeat <= goal.beatMax);
    const session = assertSession({
      goalId: goal.id,
      beatHz: goal.defaultBeat,
      durationSec: 25 * 60,
      bedId: "tanpura",
      date: goal.nightBlocked ? day : night,
    });
    assert.equal(session.plan.beatHz, goal.defaultBeat);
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
  assert.throws(() => binauralPlan(4));
  assert.throws(() => binauralPlan(41));
});

test("rendered sines stay in their own ear and pulse at the beat rate", () => {
  const { left, right, leftHz, rightHz, beatHz } = renderBinaural({
    beatHz: 40,
    seconds: 3,
    sampleRate: 44100,
  });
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

test("a shifted instrumental keeps 200 Hz on the left and puts 240 Hz on the right", () => {
  const sampleRate = 44100;
  const seconds = 3;
  const count = sampleRate * seconds;
  const mono = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const t = i / sampleRate;
    mono[i] = 0.25 * Math.sin(2 * Math.PI * 200 * t) + 0.25 * Math.sin(2 * Math.PI * 500 * t);
  }
  const { left, right } = binauralizeTrack(mono, sampleRate, 40);
  assert.equal(left.length, count);
  assert.equal(right.length, count);
  for (let i = 0; i < count; i += 1) {
    assert.equal(left[i], mono[i]);
    assert.ok(Number.isFinite(right[i]));
  }
  assert.ok(goertzel(left, sampleRate, 200) > goertzel(left, sampleRate, 240) * 40);
  assert.ok(goertzel(right, sampleRate, 240) > goertzel(right, sampleRate, 200) * 40);
  assert.ok(goertzel(right, sampleRate, 240) > goertzel(right, sampleRate, 160) * 40);
  assert.ok(goertzel(right, sampleRate, 540) > goertzel(right, sampleRate, 500) * 40);
  assert.ok(goertzel(right, sampleRate, 540) > goertzel(right, sampleRate, 600) * 20);

  const pure = new Float32Array(count);
  for (let i = 0; i < count; i += 1) pure[i] = 0.4 * Math.sin((2 * Math.PI * 200 * i) / sampleRate);
  const shifted = binauralizeTrack(pure, sampleRate, 40);
  const env = envelope(shifted.left, shifted.right, sampleRate);
  assert.ok(goertzel(env, sampleRate, 40) > goertzel(env, sampleRate, 8) * 8);
});

test("instrument beds are finite, loop cleanly, and are identical in both ears", () => {
  assert.ok(BEDS.length >= 20, `catalog has ${BEDS.length}`);
  assert.equal(new Set(BEDS.map((bed) => bed.id)).size, BEDS.length);
  for (const bed of BEDS) {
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
    assert.ok(Math.abs(left[0]) < 0.02, `${bed.id} loop start ${left[0]}`);
    assert.ok(Math.abs(left[left.length - 1]) < 0.02, `${bed.id} loop end ${left[left.length - 1]}`);
  }
});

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

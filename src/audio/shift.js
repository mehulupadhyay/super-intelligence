/** Shift every partial by the same number of hertz.
 *  A pitch ratio would make low notes beat slower than high notes.
 *  These two allpass chains stay near 90 degrees apart across the musical band
 *  (Niemitalo / musicdsp Hilbert pair). The +sin pairing was measured:
 *  200 Hz in, +40 Hz, lands on 240 Hz rather than 160 Hz.
 */

const CHAIN_I = [0.6923878, 0.9360654322959, 0.988229522686, 0.9987488452737];
const CHAIN_Q = [0.4021921162426, 0.856171088242, 0.9722909545651, 0.9952884791278];

function allpassChain(input, coeffs) {
  const out = new Float32Array(input.length);
  const previousIn = new Float64Array(coeffs.length);
  const previousOut = new Float64Array(coeffs.length);
  for (let n = 0; n < input.length; n += 1) {
    let x = input[n];
    for (let stage = 0; stage < coeffs.length; stage += 1) {
      const pole = coeffs[stage];
      const y = previousIn[stage] - pole * x + pole * previousOut[stage];
      previousIn[stage] = x;
      previousOut[stage] = y;
      x = y;
    }
    out[n] = x;
  }
  return out;
}

/** Move the whole signal up by shiftHz. Length and sample rate stay the same. */
export function shiftUp(samples, sampleRate, shiftHz) {
  if (!(samples instanceof Float32Array) || samples.length === 0) {
    throw new Error("Nothing to convert.");
  }
  if (!Number.isFinite(sampleRate) || sampleRate < 8000) {
    throw new Error("Sample rate is not usable.");
  }
  if (!Number.isFinite(shiftHz) || shiftHz <= 0 || shiftHz >= sampleRate / 4) {
    throw new Error("Shift must stay inside the musical band.");
  }
  const inPhase = allpassChain(samples, CHAIN_I);
  const quadrature = allpassChain(samples, CHAIN_Q);
  const shifted = new Float32Array(samples.length);
  const omega = (2 * Math.PI * shiftHz) / sampleRate;
  for (let n = 0; n < samples.length; n += 1) {
    const angle = omega * n;
    shifted[n] = inPhase[n] * Math.cos(angle) + quadrature[n] * Math.sin(angle);
  }
  return shifted;
}

/** Left ear keeps the recording. Right ear is the same recording, shifted up by beatHz. */
export function binauralizeTrack(mono, sampleRate, beatHz) {
  return {
    left: new Float32Array(mono),
    right: shiftUp(mono, sampleRate, beatHz),
    beatHz,
    sampleRate,
  };
}

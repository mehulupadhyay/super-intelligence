/** Goals, safe limits, and the exact binaural frequency plan. */

export const CARRIER_HZ = 200;

export const DURATION_MIN_SEC = 15 * 60;
export const DURATION_MAX_SEC = 30 * 60;

export const GOALS = [
  {
    id: "gamma",
    band: "Gamma",
    sanskrit: "स्मृति",
    name: "Working memory and focus",
    helps: "Heavy study, coding, and complex problems. The beat stays at 40 Hz.",
    beatMin: 40,
    beatMax: 40,
    defaultBeat: 40,
    nightBlocked: true,
    color: "#f0c56e",
  },
  {
    id: "beta",
    band: "Beta",
    sanskrit: "विचार",
    name: "Active thinking and alertness",
    helps: "Steady execution, attention, and long-term memory. Choose 14–20 Hz.",
    beatMin: 14,
    beatMax: 20,
    defaultBeat: 16,
    nightBlocked: true,
    color: "#e07a3d",
  },
  {
    id: "alpha",
    band: "Alpha",
    sanskrit: "कल्पना",
    name: "Creativity and open thinking",
    helps: "Brainstorming and a looser kind of focus. Choose 8–12 Hz.",
    beatMin: 8,
    beatMax: 12,
    defaultBeat: 10,
    nightBlocked: false,
    color: "#2fbfa0",
  },
  {
    id: "theta",
    band: "Theta",
    sanskrit: "ध्यान",
    name: "Association and imagination",
    helps: "Quiet divergent thinking. Choose 5–7 Hz.",
    beatMin: 5,
    beatMax: 7,
    defaultBeat: 6,
    nightBlocked: false,
    color: "#9a86e0",
  },
];

export const BEDS = [
  {
    id: "pure",
    name: "Pure tone",
    sanskrit: "शुद्ध स्वर",
    blurb: "Only the two binaural tones. Nothing else in the mix.",
  },
  {
    id: "bansuri",
    name: "Bass bansuri",
    sanskrit: "बांसुरी",
    blurb: "A slow Yaman alap on a low bansuri, the same in both ears.",
  },
  {
    id: "sitar",
    name: "Soft sitar",
    sanskrit: "सितार",
    blurb: "Sparse plucked notes over a quiet Sa drone.",
  },
  {
    id: "jalataranga",
    name: "Jala taranga",
    sanskrit: "जलतरंग",
    blurb: "Porcelain bowls struck one at a time.",
  },
  {
    id: "tanpura",
    name: "Tanpura",
    sanskrit: "तानपुरा",
    blurb: "A four-string Sa–Pa drone under the beat.",
  },
  {
    id: "nature",
    name: "Natural sound",
    sanskrit: "प्रकृति",
    blurb: "Wind, a few water drops, and one distant bird.",
  },
  {
    id: "ambient",
    name: "Ambient music",
    sanskrit: "परिवेश",
    blurb: "A soft Sa–Ga–Pa pad with a tanpura underneath.",
  },
];

const GOAL_BY_ID = new Map(GOALS.map((goal) => [goal.id, goal]));
const BED_IDS = new Set(BEDS.map((bed) => bed.id));

export function goalById(id) {
  const goal = GOAL_BY_ID.get(id);
  if (!goal) {
    throw new Error(`Unknown goal: ${id}`);
  }
  return goal;
}

export function isBedId(id) {
  return BED_IDS.has(id);
}

/** Local clock. Gamma and Beta stay off from 9:00pm until 6:00am. */
export function isWindingDownHour(date) {
  const hour = date.getHours();
  return hour >= 21 || hour < 6;
}

export function binauralPlan(beatHz, carrierHz = CARRIER_HZ) {
  if (!Number.isFinite(beatHz) || !Number.isFinite(carrierHz)) {
    throw new Error("Frequency must be a finite number.");
  }
  const beat = roundHz(beatHz);
  if (beat < 5 || beat > 40) {
    throw new Error("Beat must stay between 5 Hz and 40 Hz.");
  }
  if (carrierHz !== CARRIER_HZ) {
    throw new Error("Carrier is fixed at 200 Hz so the beat stays exact.");
  }
  return {
    carrierHz,
    leftHz: carrierHz,
    rightHz: roundHz(carrierHz + beat),
    beatHz: beat,
  };
}

export function assertSession({ goalId, beatHz, durationSec, bedId, date }) {
  const goal = goalById(goalId);
  if (!isBedId(bedId)) {
    throw new Error(`Unknown sound: ${bedId}`);
  }
  const beat = roundHz(beatHz);
  if (beat < goal.beatMin || beat > goal.beatMax) {
    throw new Error(`${goal.band} stays between ${goal.beatMin} and ${goal.beatMax} Hz.`);
  }
  if (!Number.isFinite(durationSec) || durationSec < DURATION_MIN_SEC || durationSec > DURATION_MAX_SEC) {
    throw new Error("Session length stays between 15 and 30 minutes.");
  }
  if (goal.nightBlocked && isWindingDownHour(date)) {
    const error = new Error("Gamma and Beta stay off from 9pm to 6am.");
    error.code = "NIGHT_BLOCK";
    throw error;
  }
  const plan = binauralPlan(beat);
  return {
    goal,
    bedId,
    durationSec: Math.round(durationSec),
    plan,
  };
}

function roundHz(value) {
  return Math.round(value * 10) / 10;
}

/** Render the isolated sine pair used to prove the live oscillators. */
export function renderBinaural({ beatHz, seconds, sampleRate, amplitude = 0.2 }) {
  const plan = binauralPlan(beatHz);
  const count = Math.floor(seconds * sampleRate);
  const left = new Float32Array(count);
  const right = new Float32Array(count);
  const leftOmega = 2 * Math.PI * plan.leftHz;
  const rightOmega = 2 * Math.PI * plan.rightHz;
  for (let i = 0; i < count; i += 1) {
    const t = i / sampleRate;
    left[i] = amplitude * Math.sin(leftOmega * t);
    right[i] = amplitude * Math.sin(rightOmega * t);
  }
  return { ...plan, left, right };
}

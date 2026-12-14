/** Goals and the quiet tone pair. The music itself is not shifted. */

export const DURATION_MIN_SEC = 15 * 60;
export const DURATION_MAX_SEC = 30 * 60;

export const GOALS = [
  {
    id: "gamma",
    band: "Gamma",
    sanskrit: "स्मृति",
    name: "High alert",
    helps: "40 Hz under a 340 Hz tone. One lab study found better general attention with a low carrier and quiet noise. Other studies found no memory change. People differ, and this preset is the least settled.",
    beatMin: 40,
    beatMax: 40,
    defaultBeat: 40,
    carrierHz: 340,
    noise: true,
    nightBlocked: true,
    color: "#f0c56e",
  },
  {
    id: "beta",
    band: "Beta",
    sanskrit: "विचार",
    name: "Working memory",
    helps: "Carrier 250 Hz. 15 Hz raised accuracy on a memory task in two small studies. 20 Hz helped recall in one study. 16 Hz did not help sustained attention.",
    beatMin: 14,
    beatMax: 20,
    defaultBeat: 15,
    carrierHz: 250,
    noise: false,
    nightBlocked: true,
    color: "#e07a3d",
  },
  {
    id: "alpha",
    band: "Alpha",
    sanskrit: "कल्पना",
    name: "Idea generation",
    helps: "10 Hz under a 200 Hz tone. One study found more ideas, and only in some people. It did not help a memory task. Use it to brainstorm, not to memorize.",
    beatMin: 8,
    beatMax: 12,
    defaultBeat: 10,
    carrierHz: 200,
    noise: false,
    nightBlocked: false,
    color: "#2fbfa0",
  },
  {
    id: "theta",
    band: "Theta",
    sanskrit: "ध्यान",
    name: "Winding down",
    helps: "For the evening, under a 200 Hz tone. Near 5 Hz, word recall and a memory task got worse in controlled studies. This is not a setting for study.",
    beatMin: 5,
    beatMax: 7,
    defaultBeat: 6,
    carrierHz: 200,
    noise: false,
    nightBlocked: false,
    color: "#9a86e0",
  },
];

/** Recordings are Pixabay instrumentals. The other pieces are tones shaped in the app. */
export const BEDS = [
  { id: "rec-sitar", name: "Sitar, tanpura, sarangi", sanskrit: "सितार", group: "Recordings", mark: "string", thumb: "sitar", raga: "Sitar · tanpura · sarangi", taal: "Free", blurb: "Sitar, tanpura, and sarangi, the same recording in both ears.", file: "music/sitar-tanpura-sarangi.mp3", credit: "ShidenBeatsMusic", trackTitle: "Indian music with sitar, tanpura and sarangi", creditUrl: "https://pixabay.com/music/india-indian-music-with-sitar-tanpura-and-sarangi-74577/" },
  { id: "rec-bansuri", name: "Bansuri and tabla", sanskrit: "बांसुरी", group: "Recordings", mark: "wind", thumb: "bansuri", raga: "Bansuri and tabla", taal: "Tabla cycle", blurb: "Bansuri with tabla, the same recording in both ears.", file: "music/flute-tabla.mp3", credit: "bineleyas", trackTitle: "Indian Classical Flute & Tabla", creditUrl: "https://pixabay.com/music/india-indian-classical-flute-amp-tabla-140472/" },
  { id: "rec-tanpura", name: "Tanpura drone", sanskrit: "तानपुरा", group: "Recordings", mark: "drone", thumb: "tanpura", raga: "Sa drone", taal: "Drone", blurb: "A tanpura drone, the same recording in both ears.", file: "music/tanpura-drone.mp3", credit: "ETHNICsoundscapes", trackTitle: "Indian tanpura", creditUrl: "https://pixabay.com/sound-effects/musical-indian-tanpura-313494/" },
  { id: "rec-veena", name: "Veena, Hameer Kalyan", sanskrit: "वीणा", group: "Recordings", mark: "string", thumb: "veena", raga: "Hameer Kalyan", taal: "With tabla", blurb: "Veena in Hameer Kalyan with tabla, the same recording in both ears.", file: "music/veena-hameer.mp3", credit: "Saseendran", trackTitle: "Hameer Kalyan Veena Tabla", creditUrl: "https://pixabay.com/music/india-hameer-kalyan-veena-tabla-378029/" },
  { id: "rec-harmonium", name: "Harmonium", sanskrit: "हारमोनियम", group: "Recordings", mark: "drone", thumb: "harmonium", raga: "Harmonium", taal: "Free", blurb: "Harmonium, the same recording in both ears.", file: "music/harmonium.mp3", credit: "Saseendran", trackTitle: "Harmonium Bollywood", creditUrl: "https://pixabay.com/music/india-harmonium-bollywood-377575/" },
  { id: "pure", name: "Tones only", sanskrit: "स्वर", group: "Tone", mark: "tone", thumb: "tanpura", raga: "No music", taal: "Tone", blurb: "No music. One pure tone in the left ear and one pure tone in the right ear." },
  { id: "tanpura", name: "Tanpura tones", sanskrit: "तानपुरा", group: "Drones", mark: "drone", thumb: "tanpura", raga: "Sa Pa Sa", taal: "Drone", blurb: "Four Sa–Pa strings shaped in the app, on a slow pluck cycle." },
  { id: "harmonium", name: "Harmonium tones", sanskrit: "हारमोनियम", group: "Drones", mark: "drone", thumb: "harmonium", raga: "Sa Ga Pa Ni", taal: "Held", blurb: "A held Sa–Ga–Pa–Ni reed, shaped in the app, with a slow bellows." },
  { id: "rudra", name: "Rudra veena tones", sanskrit: "रुद्र वीणा", group: "Drones", mark: "string", thumb: "veena", raga: "Low Sa", taal: "Drone", blurb: "A very low bowed Sa, shaped in the app." },
  { id: "night", name: "Night pad", sanskrit: "रात्रि", group: "Drones", mark: "pad", thumb: "tanpura", raga: "Sa Ga Pa", taal: "Held", blurb: "A quiet low Sa–Ga–Pa pad, shaped in the app." },
  { id: "bansuri", name: "Bass bansuri tones", sanskrit: "बांसुरी", group: "Winds", mark: "wind", thumb: "bansuri", raga: "Yaman", taal: "Vilambit alap", blurb: "A slow Yaman phrase on a low bansuri: Sa, Re, Ga, tivra Ma, Pa, shuddha Ni. Shaped in the app." },
  { id: "murali", name: "High bansuri tones", sanskrit: "मुरली", group: "Winds", mark: "wind", thumb: "bansuri", raga: "Yaman", taal: "Alap", blurb: "The same Yaman notes an octave higher. Shaped in the app." },
  { id: "shehnai", name: "Shehnai tones", sanskrit: "शहनाई", group: "Winds", mark: "wind", thumb: "shehnai", raga: "Yaman", taal: "Alap", blurb: "A brighter Yaman phrase, Sa through Ni. Shaped in the app." },
  { id: "sitar", name: "Sitar tones", sanskrit: "सितार", group: "Strings", mark: "string", thumb: "sitar", raga: "Sa Pa Ga", taal: "Free", blurb: "Sparse plucked notes over Sa and Pa. Shaped in the app." },
  { id: "sarod", name: "Sarod tones", sanskrit: "सरोद", group: "Strings", mark: "string", thumb: "sitar", raga: "Sa Pa", taal: "Free", blurb: "A few dark low plucks on Sa and Pa. Shaped in the app." },
  { id: "veena", name: "Veena tones", sanskrit: "वीणा", group: "Strings", mark: "string", thumb: "veena", raga: "Slow phrase", taal: "Vilambit", blurb: "Long fretted notes. Shaped in the app." },
  { id: "santoor", name: "Santoor tones", sanskrit: "संतूर", group: "Strings", mark: "string", thumb: "santoor", raga: "Yaman aroha", taal: "Free", blurb: "Hammered notes walking Sa, Re, Ga, tivra Ma, Pa, Dha, Ni. Shaped in the app." },
  { id: "swarmandal", name: "Swarmandal tones", sanskrit: "स्वरमण्डल", group: "Strings", mark: "string", thumb: "santoor", raga: "Bilawal", taal: "Gliss", blurb: "A harp gliss through shuddha swaras. Shaped in the app." },
  { id: "esraj", name: "Esraj tones", sanskrit: "इसराज", group: "Strings", mark: "string", thumb: "sitar", raga: "Slow phrase", taal: "Alap", blurb: "A slow bowed phrase. Shaped in the app." },
  { id: "dilruba", name: "Dilruba tones", sanskrit: "दिलरुबा", group: "Strings", mark: "string", thumb: "sitar", raga: "Slow phrase", taal: "Alap", blurb: "A higher bowed phrase. Shaped in the app." },
  { id: "jalataranga", name: "Jala taranga tones", sanskrit: "जलतरंग", group: "Percussion", mark: "bowl", thumb: "santoor", raga: "Bilawal", taal: "Free", blurb: "Porcelain bowls on shuddha swaras, one at a time. Shaped in the app." },
  { id: "tabla", name: "Tabla tones", sanskrit: "तबला", group: "Percussion", mark: "drum", thumb: "tabla", raga: "Theka", taal: "Keherwa", blurb: "Eight strokes in a slow keherwa. Shaped in the app, not a tabla recording." },
  { id: "mridangam", name: "Mridangam tones", sanskrit: "मृदंगम", group: "Percussion", mark: "drum", thumb: "tabla", raga: "Strokes", taal: "Slow cycle", blurb: "Deeper two-headed strokes. Shaped in the app." },
  { id: "manjira", name: "Manjira tones", sanskrit: "मंजीरा", group: "Percussion", mark: "bell", thumb: "shehnai", raga: "Jhanj", taal: "Keherwa", blurb: "Small cymbals in pairs. Shaped in the app." },
  { id: "nature", name: "Natural sound", sanskrit: "प्रकृति", group: "Nature", mark: "nature", thumb: "tanpura", raga: "No raga", taal: "Free", blurb: "Wind, a few water drops, and one distant bird. Shaped in the app." },
  { id: "rainbell", name: "Rain and bell", sanskrit: "वर्षा", group: "Nature", mark: "bell", thumb: "shehnai", raga: "No raga", taal: "Free", blurb: "Rain and a far bell. Shaped in the app." },
  { id: "ocean", name: "Ocean", sanskrit: "सागर", group: "Nature", mark: "nature", thumb: "tanpura", raga: "No raga", taal: "Slow wave", blurb: "A slow shore. Shaped in the app." },
  { id: "forest", name: "Forest dusk", sanskrit: "वन", group: "Nature", mark: "nature", thumb: "bansuri", raga: "No raga", taal: "Free", blurb: "Low wind and one two-note call. Shaped in the app." },
  { id: "ambient", name: "Ambient pad", sanskrit: "परिवेश", group: "Nature", mark: "pad", thumb: "tanpura", raga: "Sa Ga Pa", taal: "Held", blurb: "A soft Sa–Ga–Pa pad with a tanpura underneath. Shaped in the app." },
];

export const IMPORTED_BED_ID = "imported";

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

export function isPlayableBed(id) {
  return id === IMPORTED_BED_ID || BED_IDS.has(id);
}

/** Local clock. Gamma and Beta stay off from 9:00pm until 6:00am. */
export function isWindingDownHour(date) {
  const hour = date.getHours();
  return hour >= 21 || hour < 6;
}

/** Left ear is carrier − beat/2. Right ear is carrier + beat/2. Beat 0 is the comparison tone. */
export function binauralPlan(beatHz, carrierHz) {
  if (!Number.isFinite(beatHz)) {
    throw new Error("Frequency must be a finite number.");
  }
  if (!Number.isFinite(carrierHz)) {
    throw new Error("Carrier must be a finite number.");
  }
  const beat = roundHz(beatHz);
  const carrier = roundHz(carrierHz);
  if (beat !== 0 && (beat < 5 || beat > 40)) {
    throw new Error("Beat must stay between 5 Hz and 40 Hz.");
  }
  if (carrier < 100 || carrier > 1000) {
    throw new Error("Carrier stays between 100 Hz and 1000 Hz.");
  }
  const half = beat / 2;
  return {
    beatHz: beat,
    carrierHz: carrier,
    leftHz: roundHz(carrier - half),
    rightHz: roundHz(carrier + half),
    comparison: beat === 0,
  };
}

export function assertSession({ goalId, beatHz, durationSec, bedId, date, comparison = false }) {
  const goal = goalById(goalId);
  if (!isPlayableBed(bedId)) {
    throw new Error(`Unknown sound: ${bedId}`);
  }
  const beat = roundHz(beatHz);
  if (!comparison && (beat < goal.beatMin || beat > goal.beatMax)) {
    throw new Error(`${goal.band} stays between ${goal.beatMin} and ${goal.beatMax} Hz.`);
  }
  if (!Number.isFinite(durationSec) || durationSec < DURATION_MIN_SEC || durationSec > DURATION_MAX_SEC) {
    throw new Error("Session length stays between 15 and 30 minutes.");
  }
  if (!comparison && goal.nightBlocked && isWindingDownHour(date)) {
    const error = new Error("Gamma and Beta stay off from 9pm to 6am.");
    error.code = "NIGHT_BLOCK";
    throw error;
  }
  const plan = binauralPlan(comparison ? 0 : beat, goal.carrierHz);
  plan.comparison = Boolean(comparison);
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

/** The tone pair alone, one sine in each ear. Used to prove the ears stay apart. */
export function renderBinaural({ goalId, beatHz, seconds, sampleRate, amplitude = 0.2, comparison = false }) {
  const goal = goalById(goalId);
  const plan = binauralPlan(comparison ? 0 : beatHz, goal.carrierHz);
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

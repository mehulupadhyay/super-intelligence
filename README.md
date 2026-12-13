# Super Intelligence

A desktop app for macOS, Windows, and Linux that plays a real binaural beat under an Indian instrumental bed.

The beat is two pure tones. The left ear hears 200 Hz. The right ear hears 200 Hz plus the beat you chose. Headphones are required. The bansuri, sitar, jala taranga, tanpura, nature, and ambient beds are the same sample in both ears, so they cannot smear or replace the beat.

## What you can choose

| Goal | Beat | When it fits |
|---|---|---|
| Working memory and focus | Gamma, fixed at 40 Hz | Study, coding, hard problems |
| Active thinking and alertness | Beta, 14–20 Hz | Steady work and long-term memory |
| Creativity | Alpha, 8–12 Hz | Brainstorming |
| Association | Theta, 5–7 Hz | Quieter, more open thinking |

Sessions are 15 to 30 minutes, from a row of presets or a slider. The app fades out and stops by itself. Gamma and Beta cannot start from 9pm to 6am.

A safety line stays in the header and the footer. A second screen appears before any sound, and the tones start only after you confirm that you are wearing headphones.

## Why the beat is not made by ACE-Step or Naadn Brahma

ACE-Step and Naadn Brahma generate music with a neural model. That music does not lock an exact frequency into each ear. This app needs that lock, so the beat is a pair of sine oscillators and the instruments are synthesized in the app. It runs offline, with no GPU and no downloaded model.

The beds are original synthesis in the spirit of those instruments. They are not recordings.

## Safety

This is not a medical device. It does not diagnose, treat, or improve a clinical condition. Do not use it if you have epilepsy, sound sensitivity, or tinnitus. Do not use it while driving. Stop if you feel dizzy, anxious, or if your ears ring. The brain in the window breathes slowly. It does not flash at the beat rate.

## Develop

Node.js 22 or newer.

```bash
npm install
npm test
npm start
```

If the window does not open because the Electron binary is missing, download it with `node node_modules/electron/install.js` and run `npm start` again.

`npm test` renders the sine pair and checks three things: the left channel peaks at 200 Hz, the right channel peaks at 240 Hz for a 40 Hz beat, and the loudness pulse is at the beat rate. It also checks that every bed is finite, loops from silence to silence, and is copied identically to both ears.

`npm run dev` opens the app with a live reload.

## Build

Build on the system you are packaging for.

```bash
npm run dist:win     # Windows ARM64, unpacked, in release/
npm run dist:mac     # macOS, from a Mac
npm run dist:linux   # Linux, from Linux
```

The Windows package built on this machine is ARM64. An Intel Mac, an Apple silicon Mac, and Linux each need their own build.

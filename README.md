# Super Intelligence

A desktop app for macOS, Windows, and Linux that plays Indian instrumental music with a quiet binaural tone underneath.

Both ears hear the same music. A recording is mixed to one signal and copied to both ears, so the only difference between the ears is the tone. The beat is two pure tones: the left ear hears the carrier minus half the beat, and the right ear hears the carrier plus half the beat. Headphones are required. The music is not frequency-shifted. The tone follows the music, so a quiet opening keeps the tone quiet.

Five Pixabay recordings are stored in the app: sitar with tanpura and sarangi (ShidenBeatsMusic), bansuri and tabla (bineleyas), a tanpura drone (ETHNICsoundscapes), veena in Hameer Kalyan (Saseendran), and harmonium (Saseendran). The creator's name stays on screen while that piece plays. The other pieces are tones shaped in the app, each labelled with its raga or scale and its cycle. They are not studio recordings. Short pieces loop by blending the end into the beginning, so the join is not a fade to silence.

You can also open your own instrumental. Both channels become one mix, and that mix plays in each ear. The first 10 minutes of a long file are used, then the track loops until the session ends. Wav, mp3, ogg, flac, and m4a can be read. The file never leaves the computer.

## What you can choose

| Goal | Beat | Carrier | What the studies support |
|---|---|---|---|
| Working memory | Beta, default 15 Hz, range 14–20 | 250 Hz | 15 Hz helped a memory task in two small studies. 20 Hz helped recall in one. 16 Hz did not help sustained attention. |
| High alert | Gamma, fixed at 40 Hz | 340 Hz | One study found better general attention with this carrier and quiet noise. Others found no memory change. |
| Idea generation | Alpha, 8–12 Hz, default 10 | 200 Hz | More ideas in one study, only in some people. Not a memory setting. |
| Winding down | Theta, 5–7 Hz, default 6 | 200 Hz | Near 5 Hz, recall got worse in controlled studies. For the evening, not for study. |

The tone sits about 16 dB under the music, and you can move it between −25 and −10 dB. A comparison control plays the carrier in both ears with no beat. Gamma can add a very quiet white noise. Sessions are 15 to 30 minutes. Gamma and Beta cannot start from 9pm to 6am. A comparison session can.

Effects on thinking in the published studies are small, inconsistent, and different from person to person. Entrainment of brain waves is not established. This is a low-risk thing to try on yourself, not a proven way to think better.

A safety line stays in the header and the footer. A second screen appears before any sound, and the tones start only after you confirm that you are wearing headphones.

## Why the beat is not made by a music model

A music model does not lock an exact frequency into each ear. This app adds two oscillators after the music is decoded. The recordings come from Pixabay under the Pixabay Content License. The shaped tones are original synthesis. Neither path uses a neural model to make the beat.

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

`npm test` checks the tone frequencies, and it renders the live audio graph inside Electron at 44100 Hz and once at 48000 Hz. A 200 Hz tone placed only in the left buffer stays in the left ear, a 500 Hz tone placed only in the right buffer stays in the right ear, and each ear's beat tone stays on its own side. It also decodes the five embedded recordings, checks that both ears get the same samples, and checks that a quiet opening keeps the tone down. Every shaped piece must be finite, and a short loop must join on the next sample.

`npm run dev` opens the app with a live reload.

## Build

Build on the system you are packaging for.

```bash
npm run dist:win     # Windows ARM64, unpacked, in release/
npm run dist:mac     # macOS, from a Mac
npm run dist:linux   # Linux, from Linux
```

The Windows package built on this machine is ARM64. An Intel Mac, an Apple silicon Mac, and Linux each need their own build.

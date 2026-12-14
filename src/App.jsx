import { useEffect, useRef, useState } from "react";
import { BEDS, GOALS, binauralPlan, goalById, isWindingDownHour } from "./audio/plan.js";
import { TONE_DB_DEFAULT, TONE_DB_MAX, TONE_DB_MIN } from "./audio/tones.js";
import { SessionEngine } from "./audio/engine.js";
import { mountBrain } from "./scene/brain.js";
import { decodeInstrumental } from "./audio/import.js";
import thumbBansuri from "./assets/thumbs/thumb-bansuri.jpg";
import thumbHarmonium from "./assets/thumbs/thumb-harmonium.jpg";
import thumbSantoor from "./assets/thumbs/thumb-santoor.jpg";
import thumbShehnai from "./assets/thumbs/thumb-shehnai.jpg";
import thumbSitar from "./assets/thumbs/thumb-sitar.jpg";
import thumbTabla from "./assets/thumbs/thumb-tabla.jpg";
import thumbTanpura from "./assets/thumbs/thumb-tanpura.jpg";
import thumbVeena from "./assets/thumbs/thumb-veena.jpg";

const APP_VERSION = "1.2.2";
const THUMBS = {
  bansuri: thumbBansuri,
  harmonium: thumbHarmonium,
  santoor: thumbSantoor,
  shehnai: thumbShehnai,
  sitar: thumbSitar,
  tabla: thumbTabla,
  tanpura: thumbTanpura,
  veena: thumbVeena,
};

const BED_GROUPS = [];
for (const bed of BEDS) {
  const last = BED_GROUPS[BED_GROUPS.length - 1];
  if (!last || last.name !== bed.group) BED_GROUPS.push({ name: bed.group, beds: [bed] });
  else last.beds.push(bed);
}

export function App() {
  const bridge = typeof window !== "undefined" ? window.superIntelligence : null;
  const [goalId, setGoalId] = useState(() => (isWindingDownHour(new Date()) ? "alpha" : "beta"));
  const [beats, setBeats] = useState(() => Object.fromEntries(GOALS.map((goal) => [goal.id, goal.defaultBeat])));
  const [bedId, setBedId] = useState("rec-sitar");
  const [minutes, setMinutes] = useState(25);
  const [bedLevel, setBedLevel] = useState(0.8);
  const [toneDb, setToneDb] = useState(TONE_DB_DEFAULT);
  const [notchOn, setNotchOn] = useState(false);
  const [noiseOn, setNoiseOn] = useState(false);
  const [comparison, setComparison] = useState(false);
  const [track, setTrack] = useState(null);
  const [useTrack, setUseTrack] = useState(false);
  const [reading, setReading] = useState(false);
  const [trackError, setTrackError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [running, setRunning] = useState(null);
  const [notice, setNotice] = useState("");
  const [clock, setClock] = useState(() => new Date());
  const [version, setVersion] = useState(bridge?.version || APP_VERSION);
  const [update, setUpdate] = useState(null);
  const [updateNote, setUpdateNote] = useState("");
  const [checking, setChecking] = useState(false);
  const engineRef = useRef(null);
  const canvasRef = useRef(null);
  const brainRef = useRef(null);

  const goal = goalById(goalId);
  const beatHz = beats[goalId];
  const night = isWindingDownHour(clock);
  const blocked = night && goal.nightBlocked && !comparison;
  const ears = binauralPlan(comparison ? 0 : beatHz, goal.carrierHz);
  const selectedBed = BEDS.find((bed) => bed.id === bedId);
  const activeBed = useTrack ? null : selectedBed;
  const trackBusy = useTrack && (reading || !track);

  useEffect(() => {
    engineRef.current = new SessionEngine();
    return () => engineRef.current?.stop("stopped");
  }, []);

  useEffect(() => {
    if (!bridge?.getBuild) return undefined;
    let cancel = false;
    bridge.getBuild().then((info) => {
      if (!cancel && info?.version) setVersion(info.version);
    }).catch(() => {});
    return () => { cancel = true; };
  }, [bridge]);

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const brain = mountBrain(canvas);
    brainRef.current = brain;
    const observer = new ResizeObserver(() => brain.resize());
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      brain.destroy();
      brainRef.current = null;
    };
  }, []);

  useEffect(() => {
    brainRef.current?.setColor(goal.color);
  }, [goal.color]);

  useEffect(() => {
    if (!running) return;
    const active = goalById(running.goalId);
    if (active.nightBlocked && !running.comparison && isWindingDownHour(clock)) {
      engineRef.current?.stop("night");
    }
    if (clock.getTime() >= running.endsAt) {
      engineRef.current?.stop("complete");
    }
  }, [clock, running]);

  function openModal() {
    setAgreed(false);
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setAgreed(false);
  }

  async function onPickTrack(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || running) return;
    setReading(true);
    setTrackError("");
    try {
      const decoded = await decodeInstrumental(await file.arrayBuffer());
      setTrack({ name: file.name, left: decoded.left, right: decoded.right, sampleRate: decoded.sampleRate, trimmed: decoded.trimmed });
      setUseTrack(true);
    } catch (error) {
      setTrackError(error.message);
    } finally {
      setReading(false);
    }
  }

  function clearTrack() {
    setTrack(null);
    setUseTrack(false);
    setTrackError("");
  }

  async function confirmStart() {
    if (!agreed || blocked) return;
    if (useTrack && (!track || trackError)) {
      setNotice(trackError || "Choose an instrumental track first.");
      return;
    }
    setNotice("");
    try {
      const session = await engineRef.current.start({
        goalId,
        beatHz,
        durationSec: minutes * 60,
        bedId: useTrack ? "imported" : bedId,
        bedLevel,
        toneDb,
        notch: notchOn,
        noise: noiseOn,
        comparison,
        date: new Date(),
        imported: useTrack ? { left: track.left, right: track.right, sampleRate: track.sampleRate } : null,
        onEnd: (reason) => {
          setRunning(null);
          if (reason === "complete") setNotice("Session complete. The sound has stopped.");
          if (reason === "night") setNotice("It is late. Gamma and Beta have stopped.");
        },
      });
      setRunning({
        goalId,
        comparison: session.plan.comparison,
        endsAt: Date.now() + session.durationSec * 1000,
        durationSec: session.durationSec,
        beatHz: session.plan.beatHz,
      });
      setModalOpen(false);
      setAgreed(false);
    } catch (error) {
      if (error.code !== "CANCELLED") setNotice(error.message);
      setModalOpen(false);
    }
  }

  function stopSession() {
    setNotice("");
    engineRef.current?.stop("stopped");
    setRunning(null);
  }

  function setBeat(value) {
    setBeats((current) => ({ ...current, [goalId]: Number(value) }));
  }

  async function onCheckUpdate() {
    if (!bridge?.checkUpdate) {
      setUpdateNote("Update check runs in the installed app.");
      return;
    }
    setChecking(true);
    setUpdateNote("Checking the repository…");
    try {
      const result = await bridge.checkUpdate();
      setUpdate(result);
      setUpdateNote(result.updateAvailable ? "An update is available." : "This is the latest version.");
    } catch (error) {
      setUpdateNote(error.message || "The repository could not be reached.");
    } finally {
      setChecking(false);
    }
  }

  function onInstallUpdate() {
    if (!bridge?.installUpdate) return;
    setUpdateNote("Updating from the repository. The app will close and open again.");
    bridge.installUpdate().catch((error) => setUpdateNote(error.message));
  }

  function openCredit(url) {
    if (bridge?.openExternal) bridge.openExternal(url);
    else window.open(url, "_blank", "noopener");
  }

  const remainingMs = running ? Math.max(0, running.endsAt - clock.getTime()) : minutes * 60 * 1000;
  const fraction = running ? remainingMs / (running.durationSec * 1000) : 1;
  const locked = Boolean(running);
  const creditBed = activeBed?.credit ? activeBed : null;

  return (
    <div className="app">
      <header className="safety-bar">
        <div className="brand">
          <span className="brand-mark">मन्त्र</span>
          <strong>Super Intelligence</strong>
        </div>
        <p className="safety-line">Headphones in both ears. Not a medical device. This session stops by itself.</p>
      </header>

      <div className="stage">
        <aside className="panel">
          <h2>What do you want to support?</h2>
          <div className="goals">
            {GOALS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={item.id === goalId ? "plaque on" : "plaque"}
                style={{ "--swatch": item.color }}
                aria-pressed={item.id === goalId}
                disabled={locked}
                onClick={() => setGoalId(item.id)}
              >
                <span className="plaque-kicker">
                  {item.band} · {item.id === goalId ? beatHz : item.defaultBeat} Hz
                </span>
                <span className="plaque-name">{item.name}</span>
                <span className="plaque-sanskrit">{item.sanskrit}</span>
              </button>
            ))}
          </div>
          <p className="help">{goal.helps}</p>
          {goal.beatMin !== goal.beatMax && (
            <label className="slider">
              <span>Beat {beatHz} Hz</span>
              <input
                type="range"
                min={goal.beatMin}
                max={goal.beatMax}
                step="1"
                value={beatHz}
                disabled={locked}
                onChange={(event) => setBeat(event.target.value)}
              />
            </label>
          )}

          <h2>Music</h2>
          <p className="help">
            The same music plays in both ears. A recording is mixed to one signal first, so the tone is the only difference between the ears. Five recordings are ready. The other pieces are tones shaped in the app.
          </p>
          <div className={useTrack ? "import-box on" : "import-box"}>
            <h2>Your instrumental</h2>
            <p className="help">
              Choose a track. Both channels become one mix, and that mix plays in each ear. The tones underneath carry the {formatHz(ears.beatHz)} Hz beat.
            </p>
            <label className="file">
              <input
                type="file"
                accept="audio/*,.wav,.mp3,.ogg,.flac,.m4a,.aac,.aiff,.webm"
                disabled={locked || reading}
                onChange={onPickTrack}
              />
              <span>{reading ? "Reading the track…" : "Choose an instrumental"}</span>
            </label>
            {track && (
              <>
                <p className="import-name" title={track.name}>{track.name}</p>
                {track.trimmed && <p className="help">The first 10 minutes are kept. The track then loops until the session ends.</p>}
                <div className="import-actions">
                  <button type="button" className={useTrack ? "chip on" : "chip"} disabled={locked} onClick={() => setUseTrack(true)}>
                    Play this track
                  </button>
                  <button type="button" className="ghost" disabled={locked} onClick={clearTrack}>Remove</button>
                </div>
                {useTrack && <p className="help">Ready. Both ears play this track. The tones sit underneath.</p>}
              </>
            )}
            {trackError && <p className="track-error">{trackError}</p>}
          </div>
          <div className="library">
            {BED_GROUPS.map((group) => (
              <div key={group.name} className="bed-group">
                <p className="group-label">{group.name}</p>
                {group.beds.map((bed) => (
                  <button
                    key={bed.id}
                    type="button"
                    className={!useTrack && bed.id === bedId ? "bed on" : "bed"}
                    aria-pressed={!useTrack && bed.id === bedId}
                    disabled={locked}
                    onClick={() => {
                      setBedId(bed.id);
                      setUseTrack(false);
                    }}
                  >
                    <img src={THUMBS[bed.thumb] || thumbTanpura} alt="" />
                    <span>
                      <strong>{bed.name}</strong>
                      <small>{bed.sanskrit}</small>
                      <em>{bed.raga} · {bed.taal}</em>
                    </span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </aside>

        <section className="hero">
          <div className="yantra" aria-hidden="true" />
          <canvas ref={canvasRef} className="brain" />
          <div className="hero-card">
            <p className="proof" aria-live="polite">
              Both ears, the same music
              <span>{ears.comparison ? "No beat" : `Beat ${formatHz(ears.beatHz)} Hz`}</span>
              Left {formatHz(ears.leftHz)} · Right {formatHz(ears.rightHz)}
            </p>
            <p className="proof-note">
              {useTrack ? `${track.name} plays in both ears. ` : `${selectedBed.blurb} `}
              {ears.comparison
                ? `A comparison tone at ${formatHz(ears.carrierHz)} Hz plays in both ears, with no beat. `
                : `Under it, the left ear has a ${formatHz(ears.leftHz)} Hz tone and the right ear has a ${formatHz(ears.rightHz)} Hz tone. `}
              Lift either cup. That ear should still be playing the music, plus one steady tone. The beat is heard only with both cups on.
            </p>
            {creditBed && (
              <p className="credit">
                While this plays: {creditBed.trackTitle} by {creditBed.credit} via Pixabay.{" "}
                <button type="button" className="credit-link" onClick={() => openCredit(creditBed.creditUrl)}>
                  Source
                </button>
              </p>
            )}
            {notice && <p className="notice">{notice}</p>}
          </div>
        </section>

        <aside className="panel session">
          <div className="version-box">
            <p className="version-line">Version {version}</p>
            {update?.updateAvailable && <p className="update-flag">Update available</p>}
            <div className="update-row">
              <button type="button" className="ghost" disabled={checking || !bridge?.checkUpdate} onClick={onCheckUpdate}>
                {checking ? "Checking…" : "Check for update"}
              </button>
              {update?.updateAvailable && (
                <button type="button" className="solid" onClick={onInstallUpdate}>Install and restart</button>
              )}
            </div>
            {updateNote && <p className="help">{updateNote}</p>}
          </div>

          <h2>Session</h2>
          <p className="clock" aria-live="polite">{formatClock(remainingMs)}</p>
          <p className="clock-caption">{running ? "Time left. Then silence." : "Choose 15 to 30 minutes."}</p>
          <div className="presets">
            {[15, 20, 25, 30].map((value) => (
              <button
                key={value}
                type="button"
                className={value === minutes ? "chip on" : "chip"}
                disabled={locked}
                onClick={() => setMinutes(value)}
              >
                {value}
              </button>
            ))}
          </div>
          <label className="slider">
            <span>{minutes} minutes</span>
            <input
              type="range"
              min="15"
              max="30"
              step="1"
              value={minutes}
              disabled={locked}
              onChange={(event) => setMinutes(Number(event.target.value))}
            />
          </label>
          <label className="slider">
            <span>Music level</span>
            <input
              type="range"
              min="0.2"
              max="1"
              step="0.01"
              value={bedLevel}
              onChange={(event) => {
                const value = Number(event.target.value);
                setBedLevel(value);
                engineRef.current?.setBedLevel(value);
              }}
            />
          </label>
          <label className="slider">
            <span>Tone level {toneDb} dB</span>
            <input
              type="range"
              min={TONE_DB_MIN}
              max={TONE_DB_MAX}
              step="1"
              value={toneDb}
              onChange={(event) => {
                const value = Number(event.target.value);
                setToneDb(value);
                engineRef.current?.setToneDb(value);
              }}
            />
          </label>
          <p className="help">Start a few minutes before the work, then leave the session on. Effects on thinking are small and differ from person to person.</p>
          <label className="check">
            <input type="checkbox" checked={comparison} disabled={locked} onChange={(event) => setComparison(event.target.checked)} />
            <span>Comparison, no beat. The same tone plays in both ears.</span>
          </label>
          {selectedBed?.id !== "pure" || useTrack ? (
            <label className="check">
              <input type="checkbox" checked={notchOn} disabled={locked} onChange={(event) => setNotchOn(event.target.checked)} />
              <span>Ease the music a little around the tone so the tone stays clear.</span>
            </label>
          ) : null}
          {goal.noise && !comparison && (
            <label className="check">
              <input type="checkbox" checked={noiseOn} disabled={locked} onChange={(event) => setNoiseOn(event.target.checked)} />
              <span>Quiet white noise under Gamma. One study used it. Turn it off if you want only music and tones.</span>
            </label>
          )}

          <button
            type="button"
            className={running ? "play stop" : "play"}
            style={{ "--progress": `${Math.max(0, Math.min(1, fraction)) * 360}deg` }}
            disabled={!running && trackBusy}
            onClick={() => {
              if (running) stopSession();
              else if (!trackBusy) openModal();
            }}
          >
            {running ? "Stop" : reading ? "Reading" : blocked ? "Closed tonight" : "Begin"}
          </button>
          {blocked && <p className="help">Gamma and Beta stay off from 9pm to 6am. Alpha and Theta are open.</p>}

          <ol className="routine">
            <li>For memory work, use Beta at 15 Hz. Try 20 Hz when you are memorizing.</li>
            <li>Gamma at 40 Hz is experimental. Leave it if it feels harsh.</li>
            <li>Alpha is for ideas. Theta is for the evening, and it can make recall worse.</li>
          </ol>
        </aside>
      </div>

      <footer className="safety-bar footer">
        <p>
          Keep the volume at a comfortable conversation level. Stop if you feel dizzy, anxious, or if your ears ring.
          People with epilepsy should talk with a doctor first. Do not use this while driving.
          Gamma and Beta stay off from 9pm to 6am. Sessions stay between 15 and 30 minutes. The brain glow does not flash.
        </p>
      </footer>

      {modalOpen && (
        <SafetyModal
          ears={ears}
          minutes={minutes}
          bedName={useTrack ? track.name : selectedBed.name}
          goal={goal}
          blocked={blocked}
          agreed={agreed}
          onAgree={setAgreed}
          onCancel={closeModal}
          onStart={confirmStart}
          onChooseAlpha={() => {
            setGoalId("alpha");
            setComparison(false);
            closeModal();
          }}
        />
      )}
    </div>
  );
}

function SafetyModal({ ears, minutes, bedName, goal, blocked, agreed, onAgree, onCancel, onStart, onChooseAlpha }) {
  useEffect(() => {
    function onKey(event) {
      if (event.key === "Escape") onCancel();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  return (
    <div className="veil" role="presentation">
      <section className="modal" role="dialog" aria-modal="true" aria-labelledby="safety-title">
        <p className="modal-kicker">Before any sound</p>
        <h2 id="safety-title">Listen with headphones</h2>
        {blocked ? (
          <p className="modal-lead">
            It is between 9pm and 6am. {goal.band} stays off so the evening can wind down. Alpha and Theta are still available.
          </p>
        ) : (
          <p className="modal-lead">
            {goal.band}{ears.comparison ? ", comparison, no beat" : ` at ${formatHz(ears.beatHz)} Hz`}, with {bedName}, for {minutes} minutes. Then the app goes quiet.
            Both ears hear the music. The left tone is {formatHz(ears.leftHz)} Hz and the right tone is {formatHz(ears.rightHz)} Hz.
          </p>
        )}
        <div className="ears">
          <div>
            <span>Left ear</span>
            <strong>{formatHz(ears.leftHz)} Hz</strong>
          </div>
          <div className="ears-beat">{ears.comparison ? "same" : `${formatHz(ears.beatHz)} Hz`}</div>
          <div>
            <span>Right ear</span>
            <strong>{formatHz(ears.rightHz)} Hz</strong>
          </div>
        </div>
        <ul>
          <li>Speakers will not make this beat. Each ear has to hear its own signal.</li>
          <li>This is not medicine, a diagnosis, or a treatment.</li>
          <li>Do not use it if you have epilepsy, sound sensitivity, or tinnitus.</li>
          <li>Do not use it while driving or doing anything that needs your full attention.</li>
          <li>Stop at once if you feel dizzy, anxious, or if ringing in your ears starts or gets worse.</li>
          <li>The picture of the brain breathes slowly. It does not flash at the beat rate.</li>
        </ul>
        {!blocked && (
          <label className="agree">
            <input type="checkbox" checked={agreed} onChange={(event) => onAgree(event.target.checked)} />
            <span>I am wearing headphones, and I have read this.</span>
          </label>
        )}
        <div className="modal-actions">
          <button type="button" className="ghost" onClick={onCancel}>Cancel</button>
          {blocked ? (
            <button type="button" className="solid" onClick={onChooseAlpha}>Use Alpha instead</button>
          ) : (
            <button type="button" className="solid" disabled={!agreed} onClick={onStart}>Start the tones</button>
          )}
        </div>
      </section>
    </div>
  );
}

function formatHz(value) {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatClock(ms) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

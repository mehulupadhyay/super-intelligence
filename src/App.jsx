import { useEffect, useMemo, useRef, useState } from "react";
import { BEDS, GOALS, goalById, isWindingDownHour } from "./audio/plan.js";
import { SessionEngine } from "./audio/engine.js";
import { mountBrain } from "./scene/brain.js";
import { decodeInstrumental, fadeLoopEdges } from "./audio/import.js";
import { binauralizeTrack } from "./audio/shift.js";

const BED_GROUPS = [];
for (const bed of BEDS) {
  const last = BED_GROUPS[BED_GROUPS.length - 1];
  if (!last || last.name !== bed.group) BED_GROUPS.push({ name: bed.group, beds: [bed] });
  else last.beds.push(bed);
}

export function App() {
  const [goalId, setGoalId] = useState("gamma");
  const [beats, setBeats] = useState(() => Object.fromEntries(GOALS.map((goal) => [goal.id, goal.defaultBeat])));
  const [bedId, setBedId] = useState("tanpura");
  const [minutes, setMinutes] = useState(25);
  const [tone, setTone] = useState(0.62);
  const [bedLevel, setBedLevel] = useState(0.4);
  const [track, setTrack] = useState(null);
  const [useTrack, setUseTrack] = useState(false);
  const [reading, setReading] = useState(false);
  const [converting, setConverting] = useState(false);
  const [rendered, setRendered] = useState(null);
  const [trackError, setTrackError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [running, setRunning] = useState(null);
  const [notice, setNotice] = useState("");
  const [clock, setClock] = useState(() => new Date());
  const engineRef = useRef(null);
  const canvasRef = useRef(null);
  const brainRef = useRef(null);

  const goal = goalById(goalId);
  const beatHz = beats[goalId];
  const night = isWindingDownHour(clock);
  const blocked = night && goal.nightBlocked;
  const plan = useMemo(() => ({ leftHz: 200, rightHz: 200 + beatHz, beatHz }), [beatHz]);
  const selectedBed = BEDS.find((bed) => bed.id === bedId);
  const trackBusy = useTrack && !trackError && (reading || converting || !rendered || rendered.beatHz !== beatHz);

  useEffect(() => {
    engineRef.current = new SessionEngine();
    return () => engineRef.current?.stop("stopped");
  }, []);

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
    if (!track) {
      setRendered(null);
      setConverting(false);
      return undefined;
    }
    setConverting(true);
    let cancel = false;
    const handle = window.setTimeout(() => {
      try {
        const stereo = binauralizeTrack(track.samples, track.sampleRate, beatHz);
        fadeLoopEdges(stereo.left, track.sampleRate);
        fadeLoopEdges(stereo.right, track.sampleRate);
        if (cancel) return;
        setRendered(stereo);
        setTrackError("");
      } catch (error) {
        if (!cancel) {
          setRendered(null);
          setTrackError(error.message);
        }
      } finally {
        if (!cancel) setConverting(false);
      }
    }, 160);
    return () => {
      cancel = true;
      window.clearTimeout(handle);
    };
  }, [track, beatHz]);

  useEffect(() => {
    if (!running) return;
    const active = goalById(running.goalId);
    if (active.nightBlocked && isWindingDownHour(clock)) {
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
      setTrack({ name: file.name, ...decoded });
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
    if (useTrack && trackError) {
      setNotice(trackError);
      return;
    }
    if (useTrack && (converting || !rendered || rendered.beatHz !== beatHz)) {
      setNotice("The track is still converting.");
      return;
    }
    setNotice("");
    try {
      const session = await engineRef.current.start({
        goalId,
        beatHz,
        durationSec: minutes * 60,
        bedId: useTrack ? "imported" : bedId,
        tone,
        bedLevel,
        date: new Date(),
        imported: useTrack ? rendered : null,
        onEnd: (reason) => {
          setRunning(null);
          if (reason === "complete") setNotice("Session complete. The tones have stopped.");
          if (reason === "night") setNotice("It is late. Gamma and Beta have stopped.");
        },
      });
      setRunning({
        goalId,
        endsAt: Date.now() + session.durationSec * 1000,
        durationSec: session.durationSec,
        plan: session.plan,
      });
      setModalOpen(false);
      setAgreed(false);
    } catch (error) {
      setNotice(error.message);
      setModalOpen(false);
    }
  }

  function stopSession() {
    setNotice("");
    engineRef.current?.stop("stopped");
  }

  function setBeat(value) {
    setBeats((current) => ({ ...current, [goalId]: Number(value) }));
  }

  const remainingMs = running ? Math.max(0, running.endsAt - clock.getTime()) : minutes * 60 * 1000;
  const fraction = running ? remainingMs / (running.durationSec * 1000) : 1;
  const locked = Boolean(running);

  return (
    <div className="app">
      <header className="safety-bar">
        <div className="brand">
          <span className="brand-mark">नाद</span>
          <div>
            <strong>Super Intelligence</strong>
            <em>Binaural studio</em>
          </div>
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

          <h2>Sound under the beat</h2>
          <p className="help">{BEDS.length} pieces live in the app. Each one is the same in both ears, so only the two tones make the beat.</p>
          <div className={useTrack ? "import-box on" : "import-box"}>
            <h2>Your instrumental</h2>
            <p className="help">
              Choose any track. The app converts it here. The left ear keeps the recording. The right ear is shifted up by {beatHz} Hz.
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
                {converting && <p className="help">Converting to a {beatHz} Hz binaural track…</p>}
                {useTrack && !converting && rendered && <p className="help">Ready. Left ear original, right ear +{beatHz} Hz.</p>}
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
                    <BedGlyph mark={bed.mark} />
                    <span>
                      <strong>{bed.name}</strong>
                      <small>{bed.sanskrit}</small>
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
              {useTrack ? (
                <>
                  Left ear original
                  <span>Beat {beatHz} Hz</span>
                  Right ear +{beatHz} Hz
                </>
              ) : (
                <>
                  Left ear {plan.leftHz.toFixed(1)} Hz
                  <span>Beat {plan.beatHz} Hz</span>
                  Right ear {plan.rightHz.toFixed(1)} Hz
                </>
              )}
            </p>
            <p className="proof-note">
              {useTrack
                ? `${track.name} plays inside the app. The left ear is the recording. The right ear is that same recording shifted up by exactly ${beatHz} Hz.`
                : `${selectedBed.blurb} The music is the same in both ears, so only the two tones make the beat.`}
            </p>
            {notice && <p className="notice">{notice}</p>}
          </div>
        </section>

        <aside className="panel session">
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
            <span>Tone level</span>
            <input
              type="range"
              min="0.25"
              max="1"
              step="0.01"
              value={tone}
              disabled={useTrack}
              onChange={(event) => {
                const value = Number(event.target.value);
                setTone(value);
                engineRef.current?.setTone(value);
              }}
            />
          </label>
          <label className="slider">
            <span>Instrument level</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={bedLevel}
              disabled={!useTrack && bedId === "pure"}
              onChange={(event) => {
                const value = Number(event.target.value);
                setBedLevel(value);
                engineRef.current?.setBedLevel(value);
              }}
            />
          </label>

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
            {running ? "Stop" : reading ? "Reading" : trackBusy ? "Converting" : blocked ? "Closed tonight" : "Begin"}
          </button>
          {blocked && <p className="help">Gamma and Beta stay off from 9pm to 6am. Alpha and Theta are open.</p>}

          <ol className="routine">
            <li>Use 40 Hz Gamma for the hardest stretch of work.</li>
            <li>Drop to Beta when Gamma feels like too much.</li>
            <li>Use Alpha or Theta when you want ideas rather than execution.</li>
          </ol>
        </aside>
      </div>

      <footer className="safety-bar footer">
        <p>
          Stop if you feel dizzy, anxious, or if your ears ring. Do not use this with epilepsy or while driving.
          Gamma and Beta stay off from 9pm to 6am. Sessions stay between 15 and 30 minutes. The brain glow does not flash.
        </p>
      </footer>

      {modalOpen && (
        <SafetyModal
          plan={plan}
          minutes={minutes}
          bedName={useTrack ? track.name : selectedBed.name}
          goal={goal}
          blocked={blocked}
          agreed={agreed}
          imported={useTrack}
          onAgree={setAgreed}
          onCancel={closeModal}
          onStart={confirmStart}
          onChooseAlpha={() => {
            setGoalId("alpha");
            closeModal();
          }}
        />
      )}
    </div>
  );
}

function SafetyModal({ plan, minutes, bedName, goal, blocked, agreed, imported, onAgree, onCancel, onStart, onChooseAlpha }) {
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
        ) : imported ? (
          <p className="modal-lead">
            {goal.band} at {plan.beatHz} Hz, converted from {bedName}, for {minutes} minutes. Then the app goes quiet.
            The left ear is the recording. The right ear is shifted up by exactly {plan.beatHz} Hz. The 200 Hz pair is not added on top.
          </p>
        ) : (
          <p className="modal-lead">
            {goal.band} at {plan.beatHz} Hz, with {bedName.toLowerCase()}, for {minutes} minutes. Then the app goes quiet.
          </p>
        )}
        <div className="ears">
          {imported ? (
            <>
              <div>
                <span>Left ear</span>
                <strong>Original</strong>
              </div>
              <div className="ears-beat">{plan.beatHz} Hz</div>
              <div>
                <span>Right ear</span>
                <strong>+{plan.beatHz} Hz</strong>
              </div>
            </>
          ) : (
            <>
              <div>
                <span>Left ear only</span>
                <strong>{plan.leftHz.toFixed(1)} Hz</strong>
              </div>
              <div className="ears-beat">{plan.beatHz} Hz</div>
              <div>
                <span>Right ear only</span>
                <strong>{plan.rightHz.toFixed(1)} Hz</strong>
              </div>
            </>
          )}
        </div>
        <ul>
          <li>Speakers will not make this beat. Each ear has to hear its own tone.</li>
          <li>This is not medicine, a diagnosis, or a treatment.</li>
          <li>Do not use it if you have epilepsy, sound sensitivity, or tinnitus.</li>
          <li>Do not use it while driving or doing anything that needs your full attention.</li>
          <li>Stop at once if you feel dizzy, anxious, or if ringing in your ears starts or gets worse.</li>
          <li>The picture of the brain breathes slowly. It does not flash at {plan.beatHz} Hz.</li>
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

function BedGlyph({ mark }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      {mark === "wind" && (
        <>
          <path d="M4 22c6-1 8-8 14-8s6 4 10 3" />
          <circle cx="8" cy="20.5" r="1" />
          <circle cx="12" cy="18" r="1" />
        </>
      )}
      {mark === "string" && (
        <>
          <path d="M8 26c3-8 5-14 6-18" />
          <ellipse cx="20" cy="20" rx="6" ry="4" />
          <circle cx="23" cy="18.5" r="1.2" />
        </>
      )}
      {mark === "drone" && (
        <>
          <path d="M16 4v16" />
          <ellipse cx="16" cy="23" rx="6" ry="4" />
          <path d="M12 8h8M13 12h6" />
        </>
      )}
      {mark === "bowl" && (
        <>
          <ellipse cx="10" cy="20" rx="5" ry="2.2" />
          <ellipse cx="18" cy="18" rx="4" ry="1.8" />
          <ellipse cx="24" cy="21" rx="3.2" ry="1.5" />
        </>
      )}
      {mark === "drum" && (
        <>
          <ellipse cx="16" cy="18" rx="8" ry="3" />
          <path d="M8 18v5c0 2 3.5 4 8 4s8-2 8-4v-5" />
        </>
      )}
      {mark === "bell" && (
        <>
          <path d="M12 10c0 6-2 8-2 8h12s-2-2-2-8a4 4 0 0 0-8 0z" />
          <path d="M14 26h4" />
        </>
      )}
      {mark === "nature" && (
        <>
          <path d="M6 22c2-6 4-6 6 0s4 6 6 0 4-6 6 0" />
          <circle cx="22" cy="10" r="2" />
        </>
      )}
      {mark === "pad" && (
        <>
          <path d="M6 18c3-5 5 5 8 0s5 5 8 0 4-4 6 0" />
          <path d="M6 24c3-3 5 3 8 0s5 3 8 0 4-2 6 0" />
        </>
      )}
      {mark !== "wind" && mark !== "string" && mark !== "drone" && mark !== "bowl" && mark !== "drum" && mark !== "bell" && mark !== "nature" && mark !== "pad" && (
        <>
          <path d="M6 16h20" />
          <path d="M8 16c2-6 4-6 6 0s4 6 6 0 3-4 6 0" />
        </>
      )}
    </svg>
  );
}

function formatClock(ms) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

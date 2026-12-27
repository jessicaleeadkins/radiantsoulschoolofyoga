"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { runCoach } from "./actions";
import { Scorecard } from "./Scorecard";
import { Icon } from "@/components/Icon";
import { CLASS_LEVELS, POSES, STYLES, languageCheck, parseSequence, type CoachResult, type LanguageCheck, type Mode } from "@/lib/coach";
import { PoseFigure } from "@/components/PoseFigure";
import { card, field, mainButton, secondaryButton } from "@/components/ui";

// The browser's own speech-to-text, where it has one (Chrome, Edge, Safari).
type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
};
function makeRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

export type ChallengeBrief = {
  id: string;
  title: string;
  prompt: string;
  mode: string;
  style: string;
  class_level: string;
  pose: string | null;
  theme: string | null;
  due_on: string | null;
};

const SPOKEN: Mode[] = ["cue", "ask", "class", "dharma"];
const THEMED: Mode[] = ["cue", "sequence", "class", "dharma"];


const SETTINGS_KEY = "coach-settings";
// The modes where speaking is the main way in, with one big mic button.
const MIC_FIRST: Mode[] = ["cue", "class", "dharma"];

/** One kind of practice: speak or type, then get the coach's scorecard. */
export function CoachStudio({
  mode,
  staff,
  depth,
  remaining: initialRemaining,
  challenge = null,
  trial = false,
}: {
  mode: Mode;
  staff: boolean;
  depth: "200" | "300";
  remaining: number;
  challenge?: ChallengeBrief | null;
  /** On free practices rather than a daily allowance. */
  trial?: boolean;
}) {
  const [style, setStyle] = useState<string>(challenge?.style ?? "Hatha");
  const [classLevel, setClassLevel] = useState<string>(challenge?.class_level ?? "all");
  const [level, setLevel] = useState<"200" | "300">(depth);
  const [pose, setPose] = useState(challenge?.pose ?? "");
  const [theme, setTheme] = useState(challenge?.theme ?? "");
  // Speaking time, for pacing: added up across each start and stop of the mic.
  const [spoken, setSpoken] = useState(0);
  const [tick, setTick] = useState(0);
  const listenStart = useRef<number | null>(null);
  const [text, setText] = useState("");
  const [poses, setPoses] = useState<string[]>([]);
  const [nextPose, setNextPose] = useState("");
  const [pasting, setPasting] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [result, setResult] = useState<CoachResult | null>(null);
  const [language, setLanguage] = useState<LanguageCheck | null>(null);
  const [resultId, setResultId] = useState<string | null>(null);
  const [logged, setLogged] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [remaining, setRemaining] = useState(initialRemaining);
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const startedAt = useRef<number | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  useEffect(() => setCanListen(makeRecognition() !== null), []);
  // Style, class level and depth carry over from last time, unless a challenge sets them.
  const [showSettings, setShowSettings] = useState(false);
  const loaded = useRef(false);
  useEffect(() => {
    if (challenge) return;
    try {
      const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? "null") as { style?: string; classLevel?: string; level?: string } | null;
      if (saved?.style && (STYLES as readonly string[]).includes(saved.style)) setStyle(saved.style);
      if (saved?.classLevel && CLASS_LEVELS.some((l) => l.value === saved.classLevel)) setClassLevel(saved.classLevel);
      if (staff && (saved?.level === "200" || saved?.level === "300")) setLevel(saved.level);
    } catch {
      // Storage can be off; the defaults are fine.
    }
    loaded.current = true;
  }, [challenge, staff]);
  useEffect(() => {
    if (challenge || !loaded.current) return;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({ style, classLevel, level }));
    } catch {
      // Storage can be off.
    }
  }, [style, classLevel, level, challenge]);
  useEffect(() => {
    if (!listening) return;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [listening]);
  const liveSeconds = spoken + (listening && listenStart.current ? Math.round((Date.now() - listenStart.current) / 1000) : 0);
  void tick;
  useEffect(() => () => recognition.current?.stop(), []);

  function touch() {
    if (!startedAt.current) startedAt.current = Date.now();
  }

  function toggleMic() {
    if (listening) {
      recognition.current?.stop();
      return;
    }
    const r = makeRecognition();
    if (!r) return;
    r.continuous = true;
    r.interimResults = false;
    r.lang = "en-US";
    r.onresult = (e) => {
      let said = "";
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) said += e.results[i][0].transcript;
      if (said.trim()) setText((t) => (t ? `${t.trimEnd()} ${said.trim()}` : said.trim()));
    };
    r.onend = () => {
      if (listenStart.current) setSpoken((s) => s + Math.round((Date.now() - listenStart.current!) / 1000));
      listenStart.current = null;
      setListening(false);
    };
    r.onerror = (e) => {
      setListening(false);
      if (e.error === "not-allowed") setError("Please allow the microphone for this site to speak your cue.");
    };
    recognition.current = r;
    touch();
    setError(null);
    listenStart.current = Date.now();
    setListening(true);
    r.start();
  }

  function addPose() {
    const p = nextPose.trim();
    if (!p) return;
    touch();
    setPoses((list) => [...list, p]);
    setNextPose("");
  }
  function movePose(i: number, by: -1 | 1) {
    setPoses((list) => {
      const next = [...list];
      const j = i + by;
      if (j < 0 || j >= next.length) return list;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  function message(): string {
    if (mode === "sequence") return pasting ? text : poses.map((p, i) => `${i + 1}. ${p}`).join("\n");
    if (mode === "creative") return [from && `From: ${from}`, to && `To: ${to}`, text && `Notes: ${text}`].filter(Boolean).join("\n");
    return text;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    recognition.current?.stop();
    const sent = message();
    if (mode === "sequence" && parseSequence(sent).length < 2) {
      setError("Add at least two poses to review the flow.");
      return;
    }
    setPending(true);
    setError(null);
    setResult(null);
    try {
      const r = await runCoach({
        mode,
        style,
        classLevel,
        pose: mode === "cue" || mode === "ask" ? pose : undefined,
        text: sent,
        startedAt: startedAt.current ?? undefined,
        depth: staff ? level : undefined,
        theme: THEMED.includes(mode) ? theme : undefined,
        seconds: (mode === "class" || mode === "dharma") && spoken > 0 ? spoken : undefined,
        challengeId: challenge?.id,
      });
      if (r.ok) {
        setResult(r.result);
        setResultId(r.id);
        setLogged(r.loggedMinutes);
        setLanguage(mode === "cue" || mode === "sequence" ? languageCheck(sent) : null);
        setRemaining(r.remaining);
        startedAt.current = null;
        setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
      } else {
        setError(r.error);
        if (typeof r.remaining === "number") setRemaining(r.remaining);
      }
    } catch {
      setError("The coach couldn't answer just now. Please try again.");
    } finally {
      setPending(false);
    }
  }

  function again() {
    setResult(null);
    setText("");
    setSpoken(0);
    setResultId(null);
    setLogged(null);
    startedAt.current = null;
  }

  const out = remaining <= 0;
  const micFirst = MIC_FIRST.includes(mode) && canListen;
  const levelLabel = CLASS_LEVELS.find((l) => l.value === classLevel)?.label ?? "All levels";
  const themeInPanel = THEMED.includes(mode) && mode !== "dharma";
  const summary = [style, levelLabel, staff ? `${level}-hour level` : null, themeInPanel ? (theme ? `Theme: ${theme}` : "No theme") : null]
    .filter(Boolean)
    .join(" · ");
  const textLabel =
    mode === "cue"
      ? "Your cue"
      : mode === "ask"
        ? "Your question"
        : mode === "sequence"
          ? "Your sequence"
          : mode === "class"
            ? "What you said"
            : mode === "dharma"
              ? "Your Dharma talk"
              : "Anything else (optional)";

  return (
    <div className="flex flex-col gap-5">
      {challenge && (
        <div className="rounded-2xl bg-teal/10 p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-teal">Challenge from your teacher</p>
          <p className="mt-1 font-medium text-brand">{challenge.title}</p>
          <p className="mt-1 whitespace-pre-line">{challenge.prompt}</p>
          {challenge.due_on && (
            <p className="mt-1 text-sm text-ink/70">
              Due {new Date(`${challenge.due_on}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric" })}
            </p>
          )}
        </div>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        {(mode === "cue" || mode === "ask") && (
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand">{mode === "cue" ? "Pose" : "Pose (optional)"}</span>
            <input
              value={pose}
              onChange={(e) => setPose(e.target.value)}
              list="coach-poses"
              placeholder="Warrior II"
              disabled={Boolean(challenge?.pose)}
              className={field}
            />
          </label>
        )}
        {mode === "dharma" && (
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium text-brand">Theme</span>
            <input value={theme} onChange={(e) => setTheme(e.target.value)} maxLength={200} placeholder="Steadiness (sthira)" className={field} />
          </label>
        )}
        <datalist id="coach-poses">
          {POSES.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>

        {mode === "sequence" && !pasting && (
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              <input
                value={nextPose}
                onChange={(e) => setNextPose(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addPose();
                  }
                }}
                list="coach-poses"
                placeholder="Add a pose"
                aria-label="Add a pose"
                className={`${field} min-w-0 flex-1`}
              />
              <button type="button" onClick={addPose} className={secondaryButton}>
                Add
              </button>
            </div>
            {poses.length > 0 && (
              <ol className="flex flex-col gap-1">
                {poses.map((p, i) => (
                  <li key={`${p}-${i}`} className="flex items-center gap-2 rounded-xl bg-sand-light px-3 py-2">
                    <span className="w-6 text-sm text-ink/60">{i + 1}</span>
                    <span className="flex w-12 justify-center">
                      <PoseFigure name={p} size={44} />
                    </span>
                    <span className="min-w-0 flex-1">{p}</span>
                    <button type="button" onClick={() => movePose(i, -1)} disabled={i === 0} aria-label={`Move ${p} up`} className="h-9 w-9 rounded-full disabled:opacity-30">
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => movePose(i, 1)}
                      disabled={i === poses.length - 1}
                      aria-label={`Move ${p} down`}
                      className="h-9 w-9 rounded-full disabled:opacity-30"
                    >
                      ↓
                    </button>
                    <button type="button" onClick={() => setPoses((l) => l.filter((_, j) => j !== i))} aria-label={`Remove ${p}`} className="h-9 w-9 rounded-full">
                      <Icon name="x" className="mx-auto h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <button type="button" onClick={() => setPasting(true)} className="self-start text-sm text-brand underline underline-offset-4">
              Paste a sequence instead
            </button>
          </div>
        )}

        {mode === "creative" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-brand">From</span>
              <input value={from} onChange={(e) => (touch(), setFrom(e.target.value))} list="coach-poses" placeholder="Downward-Facing Dog" className={field} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm font-medium text-brand">To</span>
              <input value={to} onChange={(e) => (touch(), setTo(e.target.value))} list="coach-poses" placeholder="Pigeon Pose" className={field} />
            </label>
          </div>
        )}

        {micFirst && (
          <div className="flex flex-col items-center gap-2 py-2">
            <button
              type="button"
              onClick={toggleMic}
              aria-pressed={listening}
              aria-label={listening ? "Stop speaking" : "Start speaking"}
              className={`flex h-24 w-24 items-center justify-center rounded-full ${listening ? "animate-pulse bg-accent text-white" : "bg-brand text-white hover:bg-brand-dark"}`}
            >
              <Icon name="mic" className="h-10 w-10" />
            </button>
            <p className="text-sm text-ink/70" aria-live="polite">
              {listening
                ? "Listening… tap to stop"
                : mode === "cue"
                  ? "Tap and cue it out loud, as if you're teaching"
                  : mode === "class"
                    ? "Tap and teach out loud; we time your pacing"
                    : "Tap and give your talk; aim for one to three minutes"}
            </p>
            {(mode === "class" || mode === "dharma") && liveSeconds > 0 && (
              <p className="text-sm font-medium text-brand">
                {Math.floor(liveSeconds / 60)}:{String(liveSeconds % 60).padStart(2, "0")} spoken
              </p>
            )}
          </div>
        )}

        {(mode !== "sequence" || pasting) && (
          <div className="flex flex-col gap-2">
            <label htmlFor="coach-text" className="text-sm font-medium text-brand">
              {textLabel}
              {micFirst && <span className="font-normal text-ink/60"> · fills in as you speak, and you can type or edit</span>}
            </label>
            <textarea
              id="coach-text"
              value={text}
              onChange={(e) => (touch(), setText(e.target.value))}
              rows={mode === "sequence" || mode === "class" ? 8 : mode === "dharma" ? 6 : 4}
              placeholder={mode === "sequence" ? "One pose per line, with cues or timings if you like" : undefined}
              className={`${field} py-3`}
            />
            <div className="flex flex-wrap items-center gap-3">
              {SPOKEN.includes(mode) && !micFirst && canListen && (
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-pressed={listening}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full px-5 font-medium ${listening ? "animate-pulse bg-accent text-white" : "bg-sand-light text-brand"}`}
                >
                  <Icon name="mic" className="h-5 w-5" />
                  {listening ? "Listening… tap to stop" : "Speak"}
                </button>
              )}
              {SPOKEN.includes(mode) && !canListen && (
                <p className="text-sm text-ink/60">Tip: use the microphone on your keyboard to speak instead of typing.</p>
              )}
              {text && (
                <button
                  type="button"
                  onClick={() => {
                    setText("");
                    setSpoken(0);
                  }}
                  className="text-sm text-ink/60 underline underline-offset-4"
                >
                  Clear
                </button>
              )}
              {mode === "sequence" && (
                <button type="button" onClick={() => setPasting(false)} className="text-sm text-brand underline underline-offset-4">
                  Build it pose by pose instead
                </button>
              )}
            </div>
          </div>
        )}

        <div className="rounded-xl bg-sand-light px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-ink/80">{summary}</span>
            {!challenge && (
              <button type="button" onClick={() => setShowSettings((v) => !v)} aria-expanded={showSettings} className="font-medium text-brand underline underline-offset-4">
                {showSettings ? "Done" : "Change"}
              </button>
            )}
          </div>
          {showSettings && !challenge && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="flex flex-col gap-1">
                <span className="font-medium text-brand">Style</span>
                <select value={style} onChange={(e) => setStyle(e.target.value)} className={field}>
                  {STYLES.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-medium text-brand">Class level</span>
                <select value={classLevel} onChange={(e) => setClassLevel(e.target.value)} className={field}>
                  {CLASS_LEVELS.map((l) => (
                    <option key={l.value} value={l.value}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
              {staff && (
                <label className="flex flex-col gap-1">
                  <span className="font-medium text-brand">Coach at</span>
                  <select value={level} onChange={(e) => setLevel(e.target.value as "200" | "300")} className={field}>
                    <option value="200">200-hour level</option>
                    <option value="300">300-hour level (adjustments, meridians, Sanskrit)</option>
                  </select>
                </label>
              )}
              {themeInPanel && (
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="font-medium text-brand">Class theme or intention (optional)</span>
                  <input value={theme} onChange={(e) => setTheme(e.target.value)} maxLength={200} placeholder="Steadiness (sthira)" className={field} />
                </label>
              )}
            </div>
          )}
        </div>

        {error && (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={pending || out} className={mainButton}>
            {pending
              ? "The coach is listening…"
              : mode === "ask"
                ? "Ask the coach"
                : mode === "creative"
                  ? "Show me ideas"
                  : challenge
                    ? "Submit my challenge"
                    : "Get my scorecard"}
          </button>
          <span className="text-sm text-ink/60">
            {trial
              ? out
                ? "No free practices left. Join Cue Coach for more."
                : `${remaining} free practice${remaining === 1 ? "" : "s"} left`
              : out
                ? "No practices left today. They refresh at midnight."
                : `${remaining} left today`}
          </span>
        </div>
        <p className="text-xs text-ink/50">
          What you say is turned into text and sent to our AI model to write your feedback. AI can be wrong.{" "}
          <a href="/privacy" className="underline underline-offset-2">
            Privacy
          </a>
        </p>
      </form>

      {result && (
        <section ref={resultRef} className={`${card} flex flex-col gap-4`} aria-label="The coach's feedback">
          <Scorecard result={result} language={language} brief />
          {logged && <p className="text-sm text-teal">{logged} minutes added to your hours log, waiting for your teacher&rsquo;s approval.</p>}
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={again} className={secondaryButton}>
              Practice again
            </button>
            {resultId && (
              <Link href={`/app/coach/${resultId}`} className="self-center text-sm text-brand underline underline-offset-4">
                Open this practice
              </Link>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

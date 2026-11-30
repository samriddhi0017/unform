"use client";
/**
 * "Watch the interface reshape itself": an auto-playing replay of real
 * recorded engine turns. Each turn types the utterance into a composer,
 * lights the pipeline (text -> intent -> actions -> components) and then
 * swaps in the UI the engine actually returned, drawn by the real renderers.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { AnimatePresence, MotionConfig, motion, useInView } from "motion/react";
import { Braces, Check, ChevronLeft, ChevronRight, Info, LayoutTemplate, Mic, Pause, Play, RotateCcw, Send, Workflow } from "lucide-react";
import { usePrefersReducedMotion } from "./motion";
import { RECORDED_LABEL, compactJson, journeyLabels, journeys, presentationOf, type RecordedTurn } from "./recorded";
import { RecordedSurface, ReplayProvider, WindowFrame } from "./recorded-surface";

/** 0 typing · 1 text sent · 2 intent · 3 actions · 4 components · 5 rendered */
type Phase = 0 | 1 | 2 | 3 | 4 | 5;
const STEP_MS = 650;
const HOLD_MS = 4600;
const EASE = [0.2, 0.7, 0.2, 1] as const;

export function Showcase() {
  const reduce = usePrefersReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const inView = useInView(rootRef, { amount: 0.3 });
  const [jIdx, setJIdx] = useState(0);
  const [tIdx, setTIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>(0);
  const [userPlaying, setUserPlaying] = useState<boolean | null>(null);

  // Reduced motion: no autoplay; every turn is shown complete until the user presses play.
  const playing = userPlaying ?? !reduce;
  const shownPhase: Phase = reduce && userPlaying === null ? 5 : phase;
  const active = playing && inView;

  const j = journeys[jIdx];
  const turn = j.turns[tIdx];
  const renderedIdx = shownPhase === 5 ? tIdx : tIdx - 1;
  const rendered: RecordedTurn | undefined = j.turns[renderedIdx];

  const next = useCallback(() => {
    if (tIdx < j.turns.length - 1) setTIdx(tIdx + 1);
    else {
      setJIdx((jIdx + 1) % journeys.length);
      setTIdx(0);
    }
    setPhase(0);
  }, [tIdx, jIdx, j.turns.length]);

  useEffect(() => {
    if (!active || shownPhase === 0) return;
    const t = setTimeout(() => (shownPhase < 5 ? setPhase((shownPhase + 1) as Phase) : next()), shownPhase < 5 ? STEP_MS : HOLD_MS);
    return () => clearTimeout(t);
  }, [active, shownPhase, next]);

  const onTyped = useCallback(() => setPhase(1), []);

  const goTo = (journeyIndex: number, turnIndex: number) => {
    setJIdx(journeyIndex);
    setTIdx(turnIndex);
    setPhase(playing ? 0 : 5);
  };

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.45, ease: EASE }}>
      <ReplayProvider>
        <div ref={rootRef} className="overflow-hidden rounded-[32px] border border-line bg-paper shadow-[0_40px_120px_-60px_rgba(21,20,26,0.45)]">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b border-line px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-ink px-3 py-1 text-xs font-medium text-white">
                <span className={clsx("h-1.5 w-1.5 rounded-full", active ? "pulse-dot bg-[#9b8cff]" : "bg-white/50")} aria-hidden />
                Replay
              </span>
              <span className="text-xs text-subtle">{RECORDED_LABEL} · Local demo mode</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-full bg-porcelain p-1" role="group" aria-label="Recorded journey">
                {journeys.map((x, i) => (
                  <button
                    key={x.name}
                    type="button"
                    aria-pressed={i === jIdx}
                    onClick={() => goTo(i, 0)}
                    className={clsx(
                      "min-h-8 rounded-full px-3 text-xs font-medium transition-colors",
                      i === jIdx ? "bg-paper text-ink shadow-sm" : "text-subtle hover:text-ink",
                    )}
                  >
                    {journeyLabels[x.name] ?? x.name}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1" role="group" aria-label="Replay controls">
                <IconButton label="Previous turn" onClick={() => goTo(jIdx, Math.max(0, tIdx - 1))} disabled={tIdx === 0}>
                  <ChevronLeft size={16} />
                </IconButton>
                <IconButton label={playing ? "Pause replay" : "Play replay"} onClick={() => setUserPlaying(!playing)} primary>
                  {playing ? <Pause size={15} /> : <Play size={15} />}
                </IconButton>
                <IconButton label="Next turn" onClick={() => goTo(jIdx, Math.min(j.turns.length - 1, tIdx + 1))} disabled={tIdx === j.turns.length - 1}>
                  <ChevronRight size={16} />
                </IconButton>
                <IconButton
                  label="Replay from the first turn"
                  onClick={() => {
                    setUserPlaying(true);
                    setTIdx(0);
                    setPhase(0);
                  }}
                >
                  <RotateCcw size={15} />
                </IconButton>
              </div>
            </div>
          </div>

          {/* Turn progress */}
          <ol className="flex gap-1 px-4 pt-3 sm:px-6" aria-label="Turns in this journey">
            {j.turns.map((t, i) => (
              <li key={i} className="flex-1">
                <button
                  type="button"
                  onClick={() => goTo(jIdx, i)}
                  title={t.transcript}
                  aria-label={`Turn ${i + 1}: ${t.transcript}`}
                  aria-current={i === tIdx ? "step" : undefined}
                  className="group block w-full py-2"
                >
                  <span className="block h-1 overflow-hidden rounded-full bg-line">
                    <motion.span
                      className="block h-full rounded-full bg-ink"
                      initial={false}
                      animate={{ width: i < tIdx ? "100%" : i > tIdx ? "0%" : `${(shownPhase / 5) * 100}%` }}
                      transition={{ duration: 0.5, ease: "easeOut" }}
                    />
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <div className="grid grid-cols-1 gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:gap-6">
            {/* Left: composer + pipeline */}
            {/* On small screens the generated UI sits between the composer and the pipeline. */}
            <div className="contents min-w-0 lg:flex lg:flex-col lg:gap-4">
              <div className="order-1 min-w-0 lg:order-none">
                <Composer key={`${jIdx}-${tIdx}`} turn={turn} index={tIdx} phase={shownPhase} run={active && shownPhase === 0} onDone={onTyped} />
              </div>
              <div className="order-3 min-w-0 lg:order-none">
                <Pipeline turn={turn} phase={shownPhase} />
              </div>
            </div>

            {/* Right: the generated interface */}
            <div className="order-2 flex min-w-0 flex-col gap-3 lg:order-none">
              <WindowFrame
                className="h-[440px] sm:h-[600px] lg:h-[640px]"
                caption={
                  <span>
                    {"<UnformSurface/>"} · {rendered ? rendered.response.ui.map((c) => c.type).join(" + ") : "waiting for the first turn"}
                  </span>
                }
              >
                <AnimatePresence mode="wait" initial={false}>
                  {rendered ? (
                    <motion.div
                      // Same component types: keep the surface mounted so the renderers morph the layout in place.
                      key={`${jIdx}-${rendered.response.ui.map((c) => c.type).join("+")}`}
                      initial={{ opacity: 0, y: 18, scale: 0.985, filter: "blur(6px)" }}
                      animate={{ opacity: shownPhase === 5 ? 1 : 0.35, y: 0, scale: 1, filter: shownPhase === 5 ? "blur(0px)" : "blur(2px)" }}
                      exit={{ opacity: 0, y: -10, scale: 0.985, filter: "blur(6px)", transition: { duration: 0.22 } }}
                      className="h-full"
                    >
                      <RecordedSurface
                        group="showcase"
                        ui={rendered.response.ui}
                        label={`Interface Unform generated for: ${rendered.transcript}`}
                        className="p-4 [zoom:0.62] sm:p-6 sm:[zoom:0.7] lg:[zoom:0.72]"
                      />
                    </motion.div>
                  ) : (
                    <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex h-full items-center justify-center p-8 text-center">
                      <div>
                        <LayoutTemplate className="mx-auto text-line-strong" size={36} aria-hidden />
                        <p className="mt-3 text-sm text-subtle">The interface is generated after the words are sent.</p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                <AnimatePresence>
                  {shownPhase > 0 && shownPhase < 5 && (
                    <motion.div
                      key="gen"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className="absolute left-1/2 top-6 z-10 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-xs font-medium text-white shadow-lg"
                    >
                      <span className="pulse-dot mr-2 inline-block h-1.5 w-1.5 rounded-full bg-[#9b8cff] align-middle" aria-hidden />
                      Generating interface…
                    </motion.div>
                  )}
                </AnimatePresence>
              </WindowFrame>
              <div className="min-h-12 px-1" aria-live="polite">
                {rendered && shownPhase === 5 && (
                  <motion.p key={`${jIdx}-${renderedIdx}-say`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm leading-relaxed text-ink-2">
                    <span className="mr-2 font-mono text-[10px] uppercase tracking-wider text-subtle">Spoken reply</span>
                    <span lang={rendered.response.locale === "hi-IN" ? "hi" : "en"} className={clsx(rendered.response.locale === "hi-IN" && "font-[family-name:var(--font-deva)]")}>
                      {rendered.response.speechText}
                    </span>
                  </motion.p>
                )}
              </div>
            </div>
          </div>
        </div>
      </ReplayProvider>
    </MotionConfig>
  );
}

function IconButton({ label, onClick, disabled, primary, children }: { label: string; onClick: () => void; disabled?: boolean; primary?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={clsx(
        "flex h-9 w-9 items-center justify-center rounded-full transition-colors disabled:opacity-35",
        primary ? "bg-ink text-white hover:bg-ink-2" : "text-ink-2 hover:bg-black/5",
      )}
    >
      {children}
    </button>
  );
}

/** Looks like the real composer. Words arrive the way dictated text lands in a focused input. */
function Composer({ turn, index, phase, run, onDone }: { turn: RecordedTurn; index: number; phase: Phase; run: boolean; onDone: () => void }) {
  const words = turn.transcript.split(" ");
  const [n, setN] = useState(0);
  const done = phase > 0 || n >= words.length;

  useEffect(() => {
    if (!run) return;
    if (n >= words.length) {
      const t = setTimeout(onDone, 500);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setN((x) => x + 1), n === 0 ? 450 : 85 + (n % 3) * 30);
    return () => clearTimeout(t);
  }, [run, n, words.length, onDone]);

  const shown = phase > 0 ? turn.transcript : words.slice(0, n).join(" ");
  const dictating = run && !done;
  const hindi = turn.response.locale === "hi-IN";

  return (
    <div>
      <p className="mb-2 flex items-start gap-1.5 text-[12px] leading-snug text-ink-2">
        <Info size={13} aria-hidden className="mt-0.5 shrink-0 text-brand" />
        <span>
          <strong className="font-semibold">Focus the input, activate Wispr Flow, speak, then send.</strong>
        </span>
      </p>
      <div className={clsx("rounded-2xl border bg-porcelain p-1.5 transition-colors", dictating ? "border-brand" : "border-line-strong")}>
        <div className="flex items-end gap-2">
          <p className="min-h-[76px] flex-1 px-2.5 py-2 text-[15px] leading-snug text-ink" aria-label={`Turn ${index + 1} utterance`}>
            {shown}
            {!done && <span className="ml-0.5 inline-block h-[1.1em] w-[2px] translate-y-[3px] animate-pulse bg-brand" aria-hidden />}
          </p>
          <motion.span
            animate={phase === 1 ? { scale: [1, 0.9, 1] } : { scale: 1 }}
            transition={{ duration: 0.35 }}
            className={clsx(
              "flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors",
              done ? "bg-ink text-white" : "bg-ink/25 text-white",
            )}
            aria-hidden
          >
            <Send size={14} /> Send
          </motion.span>
        </div>
      </div>
      <div className="mt-2 flex h-6 items-center justify-between text-[11px] text-subtle">
        <span className="inline-flex items-center gap-1.5">
          {dictating ? (
            <>
              <Waveform /> Wispr Flow is inserting text
            </>
          ) : (
            <>
              <Mic size={12} aria-hidden /> Turn {index + 1} · {hindi ? "Hindi / Hinglish" : "English"}
            </>
          )}
        </span>
        <span className="font-mono">{turn.response.locale}</span>
      </div>
    </div>
  );
}

function Waveform() {
  return (
    <span className="flex h-3 items-end gap-[2px]" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.span
          key={i}
          className="w-[2px] rounded-full bg-brand"
          animate={{ height: ["30%", "100%", "45%", "80%", "30%"] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.12, ease: "easeInOut" }}
        />
      ))}
    </span>
  );
}

function Pipeline({ turn, phase }: { turn: RecordedTurn; phase: Phase }) {
  const r = turn.response;
  const changes = r.ui.flatMap((c) => c.props.changes ?? []);
  const stages = [
    {
      at: 1,
      icon: <Mic size={14} />,
      title: "Text from Wispr Flow",
      body: <p className="line-clamp-2 font-mono text-[12px] leading-relaxed text-ink-2">&ldquo;{turn.transcript}&rdquo;</p>,
    },
    {
      at: 2,
      icon: <Braces size={14} />,
      title: "Validated intent",
      body: (
        <code className="block font-mono text-[12px] leading-relaxed text-ink-2">
          {"{ "}
          <Key>type</Key>: <Str>{r.inference.intentType ?? "ui_action"}</Str>, <Key>source</Key>: <Str>{r.inference.source}</Str>
          {" }"}
        </code>
      ),
    },
    {
      at: 3,
      icon: <Workflow size={14} />,
      title: "Registered server actions",
      body: (
        <ul className="space-y-1">
          {r.actionTrace.map((a, i) => (
            <li key={i} className="min-w-0 font-mono text-[12px] leading-relaxed text-ink-2">
              <span className="font-semibold text-ink">{a.action}</span>
              <span className="text-subtle">(</span>
              <span className="break-all">{a.input ? compactJson(a.input).slice(0, 90) : ""}</span>
              <span className="text-subtle">)</span> <span className="rounded bg-ok-soft px-1 text-ok">{a.status}</span>
            </li>
          ))}
        </ul>
      ),
    },
    {
      at: 4,
      icon: <LayoutTemplate size={14} />,
      title: "Generated components",
      body: (
        <div className="space-y-1.5">
          {r.ui.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center gap-1">
              <span className="rounded-md bg-ink px-1.5 py-0.5 font-mono text-[11px] text-white">{c.type}</span>
              {presentationOf(c).map((p) => (
                <span key={p} className="rounded-md bg-brand-soft px-1.5 py-0.5 font-mono text-[11px] text-brand">
                  {p}
                </span>
              ))}
            </div>
          ))}
          {changes.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {changes.slice(0, 4).map((c) => (
                <span
                  key={c.label}
                  className={clsx(
                    "rounded-md px-1.5 py-0.5 text-[11px]",
                    c.kind === "added" ? "bg-ok-soft text-ok" : c.kind === "removed" ? "bg-danger-soft text-danger" : "bg-warn-soft text-warn",
                  )}
                >
                  {c.kind === "added" ? "+ " : c.kind === "removed" ? "− " : "~ "}
                  {c.label}
                </span>
              ))}
            </div>
          )}
        </div>
      ),
    },
  ];

  return (
    <ol className="relative space-y-2" aria-label="What the engine did for this turn">
      {stages.map((s) => {
        const state = phase > s.at ? "done" : phase === s.at ? "active" : "pending";
        return (
          <motion.li
            key={s.title}
            initial={false}
            animate={{ opacity: state === "pending" ? 0.38 : 1 }}
            className={clsx(
              "rounded-2xl border px-3.5 py-3 transition-[border-color,background-color,box-shadow] duration-300",
              state === "active" ? "border-brand bg-brand-soft/40 shadow-[0_0_0_4px_rgba(79,59,240,0.08)]" : "border-line bg-paper",
            )}
          >
            <div className="mb-1.5 flex items-center gap-2">
              <span
                className={clsx(
                  "flex h-5 w-5 items-center justify-center rounded-full transition-colors",
                  state === "done" ? "bg-ok text-white" : state === "active" ? "bg-brand text-white" : "bg-line text-subtle",
                )}
                aria-hidden
              >
                {state === "done" ? <Check size={12} strokeWidth={3} /> : s.icon}
              </span>
              <span className="text-[13px] font-semibold">{s.title}</span>
              <span className="sr-only">({state})</span>
            </div>
            {s.body}
          </motion.li>
        );
      })}
    </ol>
  );
}

function Key({ children }: { children: React.ReactNode }) {
  return <span className="text-brand">{children}</span>;
}
function Str({ children }: { children: React.ReactNode }) {
  return <span className="text-ok">&quot;{children}&quot;</span>;
}

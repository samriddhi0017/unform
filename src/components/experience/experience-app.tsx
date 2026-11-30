"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { UnformApiError, type Capabilities, type LocalePreference, type TraceEntry, type TurnResponse } from "@unform-ai/core";
import { UnformProvider, UnformSurface, useUnform } from "@unform-ai/react";
import { History, Info, Pause, Play, RotateCcw, Send, Square, Volume2, VolumeX, X } from "lucide-react";
import { SafeFallback, unformComponents } from "@/src/components/unform/renderers";
import { useSpeech } from "@/src/components/unform/use-speech";
import { Button, Pill } from "@/src/components/unform/ui";

interface HistoryItem {
  id: string;
  you: string;
  unform: string;
  source: string;
  at: string;
}

export function ExperienceApp() {
  const [localePref, setLocalePref] = useState<LocalePreference>("auto");
  return (
    <UnformProvider locale={localePref}>
      <Experience localePref={localePref} setLocalePref={setLocalePref} />
    </UnformProvider>
  );
}

export function ModeBadge({ caps, ttsEngine }: { caps: Capabilities | undefined; ttsEngine?: string }) {
  if (!caps) return <Pill>Connecting…</Pill>;
  const connected = caps.mode === "connected";
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Runtime mode">
      <Pill tone={connected ? "ok" : "warn"}>
        <span className={clsx("h-1.5 w-1.5 rounded-full", connected ? "bg-ok" : "bg-warn")} aria-hidden />
        {connected ? "Connected" : "Local demo"}
      </Pill>
      <span className="hidden sm:contents"><Pill title="Who turns your words into an intent">{caps.inference === "gemini" ? `Intent: Gemini (${caps.inferenceModel})` : "Intent: rule-based"}</Pill></span>
      <span className="hidden md:contents"><Pill title="Where session state and simulated orders are stored">
        {caps.storage === "supabase" ? "Store: Supabase" : caps.storage === "local-file" ? "Store: local file" : "Store: in-memory (ephemeral)"}
      </Pill></span>
      <span className="hidden sm:contents"><Pill title="Spoken responses">{ttsEngine === "sarvam" ? "Voice: Sarvam Bulbul" : ttsEngine === "device" ? "Voice: device TTS" : "Voice: text only"}</Pill></span>
    </div>
  );
}

function sourceLabel(t: TurnResponse) {
  const i = t.inference;
  if (i.source === "gemini") return `Gemini${i.model ? ` · ${i.model}` : ""}${i.repaired ? " · repaired" : ""}`;
  if (i.source === "ui_action") return "Tapped action";
  if (i.fallbackReason) return `Rule-based fallback (Gemini failed: ${i.fallbackReason})`;
  return "Rule-based parser (Local demo)";
}

function TracePanel({ trace, turn }: { trace: TraceEntry[]; turn: TurnResponse }) {
  return (
    <details className="group rounded-2xl border border-line bg-paper/70 px-4 py-3 text-sm">
      <summary className="cursor-pointer select-none font-medium text-ink-2">
        What Unform did <span className="text-muted">· {sourceLabel(turn)} · revision {turn.revision}</span>
      </summary>
      <ol className="mt-3 space-y-2 font-mono text-xs">
        <li className="text-muted">intent: {turn.inference.intentType ?? "—"}</li>
        {trace.length === 0 && <li className="text-muted">No action executed (clarification only).</li>}
        {trace.map((t, i) => (
          <li key={i} className="rounded-lg bg-black/[0.03] p-2">
            <span className={clsx("font-semibold", t.status === "ok" ? "text-ok" : t.status === "skipped" ? "text-warn" : "text-danger")}>{t.status}</span> {t.action}({JSON.stringify(t.input)}) — {t.summary}{" "}
            <span className="text-muted">{t.durationMs}ms</span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Experience({ localePref, setLocalePref }: { localePref: LocalePreference; setLocalePref: (l: LocalePreference) => void }) {
  const { snapshot, lastTurn, components, speechText, busy, error, sendTurn, reset } = useUnform();
  const caps = snapshot?.capabilities;
  const speech = useSpeech({ serverTts: caps?.tts === "sarvam" });
  const [text, setText] = useState("");
  const [startedLocal, setStarted] = useState(false);
  const [localHistory, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [lastSent, setLastSent] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const spokenFor = useRef<string | null>(null);
  const locale = lastTurn?.locale ?? snapshot?.locale ?? "hi-IN";
  const hi = locale === "hi-IN";

  // Resumed sessions skip the start screen and restore server-side history.
  const started = startedLocal || (!!snapshot?.resumed && snapshot.revision > 0);
  const history = useMemo(() => {
    const restored: HistoryItem[] = (snapshot?.recentTurns ?? []).map((t) => ({ id: t.turnId, you: t.transcript, unform: t.speechText, source: t.source, at: t.at }));
    const seen = new Set(localHistory.map((h) => h.id));
    return [...restored.filter((h) => !seen.has(h.id)), ...localHistory].slice(-30);
  }, [snapshot, localHistory]);

  // Speak each new turn once.
  useEffect(() => {
    if (!lastTurn || spokenFor.current === lastTurn.turnId) return;
    spokenFor.current = lastTurn.turnId;
    void speech.speak(lastTurn.speechText, lastTurn.locale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastTurn]);

  const submit = useCallback(
    async (value?: string) => {
      const t = (value ?? text).trim();
      if (!t || busy) return;
      speech.stop();
      setStarted(true);
      setLastSent(t);
      const r = await sendTurn(t);
      if (r) {
        setText("");
        setHistory((h) => [...h, { id: r.turnId, you: t, unform: r.speechText, source: r.inference.source, at: new Date().toISOString() }].slice(-30));
      }
      inputRef.current?.focus();
    },
    [text, busy, sendTurn, speech],
  );

  const start = () => {
    setStarted(true);
    if (snapshot) void speech.speak(snapshot.speechText, snapshot.locale, true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const onReset = async () => {
    speech.stop();
    const s = await reset();
    if (s) {
      setHistory([]);
      setText("");
      setStarted(false);
      spokenFor.current = null;
    }
  };

  const errorMessage = useMemo(() => {
    if (!error) return null;
    if (error instanceof UnformApiError) {
      if (error.code === "revision_conflict") return "This session changed in another tab or request. I reloaded the latest state — nothing was applied twice. Please send again.";
      if (error.code === "network") return "Network problem. Your draft and filters are safe on the server. Retry when you're back online.";
      if (error.code === "rate_limited") return error.message;
      return `${error.message}`;
    }
    return error.message;
  }, [error]);

  const welcome = !started || (components.length === 1 && components[0]?.type === "clarification" && components[0].id === "welcome");

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b border-line bg-porcelain/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/" className="font-display text-xl font-bold tracking-tight">
              unform<span className="text-accent">.</span>
            </Link>
            <ModeBadge caps={caps} ttsEngine={speech.engine} />
          </div>
          <div className="flex items-center gap-2">
            <label className="sr-only" htmlFor="lang">
              Response language
            </label>
            <select
              id="lang"
              value={localePref}
              onChange={(e) => setLocalePref(e.target.value as LocalePreference)}
              className="min-h-9 rounded-full border border-line-strong bg-paper px-3 text-sm"
            >
              <option value="auto">Language: Auto</option>
              <option value="hi-IN">हिन्दी / Hinglish</option>
              <option value="en-IN">English</option>
            </select>
            <Button size="sm" variant="ghost" onClick={() => setShowHistory((s) => !s)} aria-expanded={showHistory} aria-controls="history">
              <History size={16} aria-hidden /> History
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void onReset()} disabled={busy}>
              <RotateCcw size={16} aria-hidden /> Reset
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-4 pb-48 pt-6 sm:px-6">
        <main className="min-w-0 flex-1 space-y-5" aria-live="polite" aria-busy={busy}>
          {welcome ? (
            <section className="mx-auto flex max-w-2xl flex-col items-center pt-[8vh] text-center">
              <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted">Demo · smartphone discovery</p>
              <h1 className="mt-3 font-display text-4xl font-semibold leading-[1.05] sm:text-5xl">
                {hi ? "बोलिए, कैसा फ़ोन चाहिए।" : "Say what phone you need."}
              </h1>
              <p className="mt-4 max-w-lg text-lg text-ink-2">
                Hindi, English or Hinglish. Unform turns it into filters, comparisons and a simulated checkout — real interface, not a chat bubble.
              </p>
              {!snapshot && error && (
                <Button variant="secondary" size="lg" className="mt-8" onClick={() => location.reload()}>
                  <RotateCcw size={18} aria-hidden /> Retry connecting
                </Button>
              )}
              {!started && (
                <Button variant="primary" size="lg" className="mt-8" onClick={start} disabled={!snapshot}>
                  <Play size={18} aria-hidden /> Start {caps?.tts === "sarvam" ? "with spoken greeting" : ""}
                </Button>
              )}
              {started && components[0]?.type === "clarification" && (
                <div className="mt-8 w-full text-left">
                  <UnformSurface components={unformComponents} fallback={SafeFallback} />
                </div>
              )}
            </section>
          ) : (
            <>
              {speechText && (
                <section aria-label="Unform's reply" className="rise rounded-3xl bg-ink px-5 py-4 text-white">
                  <div className="flex items-start gap-3">
                    <p className={clsx("flex-1 text-[17px] leading-relaxed", hi && "font-[family-name:var(--font-deva)]")}>{speechText}</p>
                    <div className="flex shrink-0 gap-1">
                      {speech.status === "playing" || speech.status === "loading" ? (
                        <button className="rounded-full p-2 hover:bg-white/10" onClick={speech.stop} aria-label="Stop speaking">
                          <Square size={16} />
                        </button>
                      ) : (
                        <button className="rounded-full p-2 hover:bg-white/10" onClick={speech.replay} aria-label="Replay spoken response">
                          <Play size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                  {speech.detail && <p className="mt-2 text-xs text-white/60">{speech.detail}</p>}
                </section>
              )}
              <UnformSurface components={unformComponents} fallback={SafeFallback} className="gap-5" />
              {lastTurn && <TracePanel trace={lastTurn.actionTrace} turn={lastTurn} />}
            </>
          )}
        </main>

        {showHistory && (
          <aside id="history" className="fixed inset-y-0 right-0 z-30 w-full max-w-sm overflow-y-auto border-l border-line bg-paper p-5 shadow-xl lg:static lg:z-0 lg:max-h-[calc(100dvh-8rem)] lg:rounded-3xl lg:border lg:shadow-none" aria-label="Conversation history">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">Conversation</h2>
              <button onClick={() => setShowHistory(false)} aria-label="Close history" className="rounded-full p-2 hover:bg-black/5">
                <X size={18} />
              </button>
            </div>
            {history.length === 0 && <p className="text-sm text-muted">Nothing yet.</p>}
            <ol className="space-y-4">
              {history.map((h) => (
                <li key={h.id} className="space-y-1.5 text-sm">
                  <p className="rounded-2xl rounded-br-sm bg-accent-soft px-3 py-2 text-ink">{h.you}</p>
                  <p className="px-1 text-ink-2">{h.unform}</p>
                  <p className="px-1 font-mono text-[10px] uppercase tracking-wider text-muted">{h.source === "gemini" ? "Gemini" : h.source === "ui_action" ? "tap" : "rules"}</p>
                </li>
              ))}
            </ol>
          </aside>
        )}
      </div>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-porcelain/95 backdrop-blur">
        <form
          className="mx-auto max-w-3xl px-4 py-3 sm:px-6"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          {errorMessage && (
            <div role="alert" className="mb-2 flex items-center justify-between gap-3 rounded-2xl bg-danger-soft px-4 py-2 text-sm text-danger">
              <span>{errorMessage}</span>
              {lastSent && (
                <Button size="sm" variant="secondary" onClick={() => void submit(lastSent)} disabled={busy}>
                  Retry
                </Button>
              )}
            </div>
          )}
          <label htmlFor="utterance" className="mb-1.5 flex items-center gap-2 text-[13px] text-ink-2">
            <Info size={14} aria-hidden className="text-accent" />
            <span>
              <strong>Focus the input, activate Wispr Flow, speak, then send.</strong>{" "}
              <a className="underline decoration-line-strong underline-offset-2 hover:text-ink" href="https://wisprflow.ai/india" target="_blank" rel="noreferrer">
                Get Flow
              </a>
              <span className="hidden text-muted sm:inline"> · No Flow? Typing works as a manual fallback.</span>
            </span>
          </label>
          <div className="flex items-end gap-2 rounded-3xl border border-line-strong bg-paper p-2 focus-within:border-ink">
            <textarea
              id="utterance"
              ref={inputRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void submit();
                }
              }}
              rows={2}
              maxLength={600}
              placeholder={hi ? "जैसे: मुझे 20,000 तक का फ़ोन चाहिए, battery अच्छी हो…" : "e.g. I need a phone under 20,000 with a good battery…"}
              className="max-h-40 min-h-12 flex-1 resize-none bg-transparent px-3 py-2 text-[17px] leading-snug outline-none focus-visible:outline-none placeholder:text-muted"
              aria-describedby="composer-hint"
            />
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => (speech.muted ? speech.setMuted(false) : (speech.stop(), speech.setMuted(true)))}
                className="flex h-11 w-11 items-center justify-center rounded-full text-ink-2 hover:bg-black/5"
                aria-pressed={speech.muted}
                aria-label={speech.muted ? "Unmute spoken responses" : "Mute spoken responses"}
              >
                {speech.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
              </button>
              {(speech.status === "playing" || speech.status === "loading") && (
                <button type="button" onClick={speech.stop} className="flex h-11 w-11 items-center justify-center rounded-full text-ink-2 hover:bg-black/5" aria-label="Stop speaking">
                  <Pause size={18} />
                </button>
              )}
              <Button type="submit" variant="primary" disabled={busy || !text.trim()} className="h-11 w-11 !px-0 sm:w-auto sm:!px-5" aria-label="Send">
                {busy ? <span className="pulse-dot h-2 w-2 rounded-full bg-white" aria-hidden /> : <Send size={17} aria-hidden />}
                <span className="hidden sm:inline">{busy ? "Working" : "Send"}</span>
              </Button>
            </div>
          </div>
          <p id="composer-hint" className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className="hidden sm:inline">Enter to send · Shift+Enter for a new line · Nothing is sent until you press Send.</span>
            {caps?.tts !== "sarvam" && (
              <label className="inline-flex items-center gap-1.5">
                <input type="checkbox" checked={speech.deviceVoice} onChange={(e) => speech.setDeviceVoice(e.target.checked)} />
                Use device voice (browser TTS, not Sarvam)
              </label>
            )}
          </p>
        </form>
      </div>
    </div>
  );
}

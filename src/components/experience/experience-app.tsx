"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import clsx from "clsx";
import { UnformApiError, type Capabilities, type LocalePreference, type TurnResponse } from "@unform-ai/core";
import { UnformProvider, UnformSurface, useUnform } from "@unform-ai/react";
import { AnimatePresence, LayoutGroup, motion, MotionConfig, useReducedMotion } from "motion/react";
import { ArrowUp, Globe, History, Info, Play, RotateCcw, ScanSearch, Square, Volume2 } from "lucide-react";
import { SafeFallback, unformComponents } from "@/src/components/unform/renderers";
import { useSpeech } from "@/src/components/unform/use-speech";
import { Button, Pill } from "@/src/components/unform/ui";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Drawer, DrawerContent, DrawerTitle } from "@/components/ui/drawer";
import { UnformLens } from "./lens";
import { ViewControls } from "./view-controls";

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
      <MotionConfig reducedMotion="user">
        <Experience localePref={localePref} setLocalePref={setLocalePref} />
      </MotionConfig>
    </UnformProvider>
  );
}

export function ModeBadge({ caps, ttsEngine }: { caps: Capabilities | undefined; ttsEngine?: string }) {
  if (!caps) return <Pill>Connecting…</Pill>;
  const connected = caps.mode === "connected";
  return (
    <div className="flex min-w-0 items-center gap-1.5" aria-label="Runtime mode">
      <Pill tone={connected ? "ok" : "warn"} className="shrink-0 max-sm:px-2 max-sm:text-[11px]">
        <span className={clsx("h-1.5 w-1.5 rounded-full", connected ? "bg-ok" : "bg-warn")} aria-hidden />
        {connected ? "Connected" : "Local demo"}
      </Pill>
      <span className="hidden lg:contents">
        <Pill title="Who turns your words into an intent">{caps.inference === "gemini" ? `Intent: Gemini (${caps.inferenceModel})` : "Intent: rule-based"}</Pill>
        <Pill title="Where session state and simulated orders are stored">
          {caps.storage === "supabase" ? "Store: Supabase" : caps.storage === "local-file" ? "Store: local file" : "Store: in-memory (ephemeral)"}
        </Pill>
        <Pill title="Spoken responses">
          {ttsEngine === "off" ? "Voice: off" : ttsEngine === "sarvam" ? "Voice: Sarvam Bulbul" : ttsEngine === "device" ? "Voice: device TTS" : "Voice: text only"}
        </Pill>
      </span>
    </div>
  );
}

const xlQuery = "(min-width: 1280px)";
function subscribeXl(cb: () => void) {
  const m = window.matchMedia(xlQuery);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
function useIsDesktop() {
  return useSyncExternalStore(subscribeXl, () => window.matchMedia(xlQuery).matches, () => false);
}

/** Decorative illustration for the start screen: one interface re-forming into three layouts. */
function MorphDemo() {
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((v) => (v + 1) % 3), 2200);
    return () => clearInterval(t);
  }, [reduce]);
  const layout = (["grid", "spotlight", "list"] as const)[i]!;
  const labels = { grid: "“battery achhi ho”", spotlight: "“sirf best wala”", list: "“list mein dikhao”" };
  return (
    <div className="mx-auto mt-10 w-full max-w-md" aria-hidden>
      <div className="surface-card rounded-[26px] border border-line/80 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <AnimatePresence mode="wait">
            <motion.span key={layout} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} className="font-mono text-[12px] text-brand">
              {labels[layout]}
            </motion.span>
          </AnimatePresence>
          <span className="font-mono text-[10.5px] uppercase tracking-wider text-subtle">layout: {layout}</span>
        </div>
        <div className={clsx("grid gap-2", layout === "grid" && "grid-cols-3", layout === "spotlight" && "grid-cols-3", layout === "list" && "grid-cols-1")}>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <motion.div
              key={k}
              layout
              transition={{ type: "spring", stiffness: 260, damping: 28 }}
              className={clsx(
                "rounded-xl",
                k === 0 ? "bg-brand/80" : "bg-ink/[0.08]",
                layout === "grid" && "h-16",
                layout === "spotlight" && (k === 0 ? "col-span-3 h-24" : k < 4 ? "h-9" : "hidden"),
                layout === "list" && (k < 5 ? "h-5" : "hidden"),
              )}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

const HINGLISH_MARKERS = /\b(mujhe|chahiye|dikhao|karo|kar|wala|wale|wali|kya|hai|hota|tak|aur|lekin|mat|nahi|haan|sirf|pehle|pehla|dusre|teesre|ka|ki|ke|mein|bhi|achhi|achha|batao|bada|badi|sabse|mera|mere)\b/i;

/** Loading text in the same language/script the user just used (no reply locale is known yet). */
function generatingLabel(text: string | null, pref: LocalePreference): string {
  if (pref === "en-IN") return "Building your interface…";
  const t = text ?? "";
  if (pref === "hi-IN" || /[\u0900-\u097F]/.test(t)) return "आपके लिए interface बना रहा हूँ…";
  if (HINGLISH_MARKERS.test(t)) return "Aapke liye interface bana raha hoon…";
  return "Building your interface…";
}

function Experience({ localePref, setLocalePref }: { localePref: LocalePreference; setLocalePref: (l: LocalePreference) => void }) {
  const { snapshot, lastTurn, components, speechText, busy, error, sendTurn, reset } = useUnform();
  const caps = snapshot?.capabilities;
  const speech = useSpeech({ serverTts: caps?.tts === "sarvam" });
  const desktop = useIsDesktop();
  const [text, setText] = useState("");
  const [startedLocal, setStarted] = useState(false);
  const [localHistory, setHistory] = useState<HistoryItem[]>([]);
  const [showHistory, setShowHistory] = useState(false);
  const [lensOpen, setLensOpen] = useState(false);
  const [lastSent, setLastSent] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const spokenFor = useRef<string | null>(null);
  const pendingChip = useRef<string | null>(null);
  const locale = lastTurn?.locale ?? snapshot?.locale ?? "hi-IN";
  const hi = locale === "hi-IN";

  // Resumed sessions skip the start screen and restore server-side history.
  const started = startedLocal || (!!snapshot?.resumed && snapshot.revision > 0);
  const history = useMemo(() => {
    const restored: HistoryItem[] = (snapshot?.recentTurns ?? []).map((t) => ({ id: t.turnId, you: t.transcript, unform: t.speechText, source: t.source, at: t.at }));
    const seen = new Set(localHistory.map((h) => h.id));
    return [...restored.filter((h) => !seen.has(h.id)), ...localHistory].slice(-30);
  }, [snapshot, localHistory]);

  const record = useCallback((r: TurnResponse, you: string) => {
    setHistory((h) => (h.some((x) => x.id === r.turnId) ? h : [...h, { id: r.turnId, you, unform: r.speechText, source: r.inference.source, at: new Date().toISOString() }].slice(-30)));
  }, []);

  // Speak each new turn once (useSpeech does nothing while voice is off: no /api/tts call).
  // Turns started from a suggestion chip inside a rendered component are recorded here too.
  useEffect(() => {
    if (!lastTurn || spokenFor.current === lastTurn.turnId) return;
    spokenFor.current = lastTurn.turnId;
    if (pendingChip.current && lastTurn.inference.source !== "ui_action") {
      record(lastTurn, pendingChip.current);
    }
    pendingChip.current = null;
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
      pendingChip.current = null;
      const r = await sendTurn(t);
      if (r) {
        if (value === undefined) setText("");
        record(r, t);
      }
      inputRef.current?.focus();
    },
    [text, busy, sendTurn, speech, record],
  );

  const start = () => {
    setStarted(true);
    if (snapshot && speech.voiceOn) void speech.speak(snapshot.speechText, snapshot.locale);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const onReset = async () => {
    speech.stop();
    setText("");
    setHistory([]);
    setStarted(false);
    spokenFor.current = null;
    await reset();
  };

  const errorMessage = useMemo(() => {
    if (!error) return null;
    if (error instanceof UnformApiError) {
      if (error.code === "revision_conflict") return "This session changed in another tab or request. I reloaded the latest state — nothing was applied twice. Please send again.";
      if (error.code === "network") return "Network problem. Your draft and filters are safe on the server. Retry when you're back online.";
      return error.message;
    }
    return error.message;
  }, [error]);

  const welcome = !started || (components.length === 1 && components[0]?.type === "clarification" && components[0].id === "welcome");
  const said = lastTurn ? (history.find((h) => h.id === lastTurn.turnId)?.you ?? null) : null;
  const speaking = speech.status === "playing" || speech.status === "loading";
  const lens = <UnformLens turn={lastTurn} said={said} components={components} />;

  return (
    <div className="flex min-h-dvh flex-col bg-porcelain">
      <header className="glass sticky top-0 z-30 border-b border-black/[0.06]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-8">
          <Link href="/" className="shrink-0 font-display text-[17px] font-bold tracking-tight sm:text-xl">
            unform<span className="text-brand">.</span>
          </Link>
          <ModeBadge caps={caps} ttsEngine={speech.voiceOn ? speech.engine : "off"} />
          <div className="ml-auto flex shrink-0 items-center gap-0 sm:gap-1.5">
            <Select value={localePref} onValueChange={(v) => setLocalePref(v as LocalePreference)}>
              <SelectTrigger aria-label="Response language" className="!h-9 rounded-full border-transparent bg-transparent px-2 text-[13px] hover:bg-black/[0.05] max-sm:[&>svg:last-child]:hidden sm:border-line-strong/70 sm:bg-white/60 sm:px-2.5">
                <Globe size={15} className="text-ink-2" aria-hidden />
                <span className="hidden sm:contents">
                  <SelectValue />
                </span>
              </SelectTrigger>
              <SelectContent position="popper" align="end">
                <SelectItem value="auto">Language: Auto</SelectItem>
                <SelectItem value="hi-IN">हिन्दी / Hinglish</SelectItem>
                <SelectItem value="en-IN">English</SelectItem>
              </SelectContent>
            </Select>
            <Tooltip>
              <TooltipTrigger asChild>
                <label htmlFor="voice-switch" className="flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-1.5 text-[13px] font-medium text-ink-2 hover:bg-black/[0.05] sm:gap-2 sm:px-2.5">
                  <span>Voice</span>
                  <Switch id="voice-switch" checked={speech.voiceOn} onCheckedChange={(on) => speech.setVoiceOn(on)} className="data-checked:!bg-brand" />
                </label>
              </TooltipTrigger>
              <TooltipContent side="bottom">Sarvam Bulbul spoken replies</TooltipContent>
            </Tooltip>
            <Button size="sm" variant="ghost" onClick={() => setShowHistory(true)} aria-label="History" className="!min-h-9 !px-2 sm:!px-2.5">
              <History size={16} aria-hidden /> <span className="hidden md:inline">History</span>
            </Button>
            <Button size="sm" variant="ghost" onClick={() => void onReset()} disabled={busy} aria-label="Reset" className="!min-h-9 !px-2 sm:!px-2.5">
              <RotateCcw size={16} aria-hidden /> <span className="hidden md:inline">Reset</span>
            </Button>
          </div>
        </div>
      </header>

      <div className={clsx("mx-auto grid w-full max-w-[1440px] flex-1 gap-8 px-4 sm:px-6 lg:px-8", desktop && "grid-cols-[minmax(0,1fr)_360px]")}>
        <main className="@container min-w-0 pb-64 pt-6 sm:pt-8" aria-busy={busy}>
          {welcome ? (
            <section className="mx-auto flex max-w-2xl flex-col items-center pt-[6vh] text-center">
              <p className="inline-flex items-center gap-2 rounded-full border border-line/80 bg-white/70 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.16em] text-subtle">
                <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden /> Demo · smartphone discovery
              </p>
              <h1 className="mt-5 font-display text-[40px] font-semibold leading-[1.02] tracking-tight text-balance sm:text-6xl">
                {hi ? "बोलिए, कैसा फ़ोन चाहिए।" : "Say what phone you need."}
              </h1>
              <p className="mt-4 max-w-lg text-[17px] leading-relaxed text-ink-2 text-balance sm:text-lg">
                Hindi, English or Hinglish. The interface is generated from what you ask, and re-forms as you change your mind: spotlight, cards, a simple view, a comparison or a checkout.
              </p>
              {!snapshot && error && (
                <Button variant="secondary" size="lg" className="mt-8" onClick={() => location.reload()}>
                  <RotateCcw size={18} aria-hidden /> Retry connecting
                </Button>
              )}
              {!started && (
                <>
                  <Button variant="primary" size="lg" className="mt-8 min-w-40" onClick={start} disabled={!snapshot || busy}>
                    <Play size={18} aria-hidden /> Start {caps?.tts === "sarvam" && speech.voiceOn ? "with spoken greeting" : ""}
                  </Button>
                  <MorphDemo />
                </>
              )}
              {started && components[0]?.type === "clarification" && (
                <div className="mt-8 w-full text-left" onClickCapture={(e) => (pendingChip.current = (e.target as HTMLElement).closest("button")?.textContent ?? null)}>
                  <UnformSurface components={unformComponents} fallback={SafeFallback} />
                </div>
              )}
            </section>
          ) : (
            <LayoutGroup>
              <div className="space-y-5">
                {speechText && (
                  <motion.section layout aria-label="Unform's reply" className="space-y-2">
                    {said && (
                      <p className="ml-auto w-fit max-w-[85%] rounded-[20px] rounded-br-md bg-ink/[0.06] px-3.5 py-2 text-[14px] leading-snug text-ink-2">
                        <span className="sr-only">You said: </span>
                        {said}
                      </p>
                    )}
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand to-[#8b7bff] font-display text-sm font-bold text-white shadow-[0_6px_14px_-6px_rgba(91,76,240,0.7)]" aria-hidden>
                        u
                      </span>
                      <div className="min-w-0 flex-1">
                        <AnimatePresence mode="wait" initial={false}>
                          <motion.p
                            key={speechText}
                            initial={{ opacity: 0, y: 4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="text-[16px] leading-relaxed text-ink sm:text-lg"
                          >
                            {speechText}
                          </motion.p>
                        </AnimatePresence>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1">
                          {speech.voiceOn &&
                            (speaking ? (
                              <Button size="sm" variant="ghost" onClick={speech.stop} aria-label="Stop speaking" className="!min-h-8 !px-2.5 text-[12.5px]">
                                <Square size={13} aria-hidden /> Stop
                              </Button>
                            ) : (
                              <Button size="sm" variant="ghost" onClick={speech.replay} aria-label="Replay spoken response" className="!min-h-8 !px-2.5 text-[12.5px]">
                                <Volume2 size={14} aria-hidden /> Replay
                              </Button>
                            ))}
                          {!desktop && (
                            <Button size="sm" variant="ghost" onClick={() => setLensOpen(true)} className="!min-h-8 !px-2.5 text-[12.5px] text-brand">
                              <ScanSearch size={14} aria-hidden /> How Unform built this
                            </Button>
                          )}
                          {speech.voiceOn && speech.detail && <span className="text-xs text-subtle">{speech.detail}</span>}
                        </div>
                      </div>
                    </div>
                  </motion.section>
                )}
                <ViewControls components={components} onSay={(t) => void submit(t)} />
                <div onClickCapture={(e) => (pendingChip.current = (e.target as HTMLElement).closest("[data-utterance]")?.getAttribute("data-utterance") ?? (e.target as HTMLElement).closest("button")?.textContent ?? null)}>
                  <div className="relative">
                    <div className={busy ? "pointer-events-none scale-[0.995] opacity-40 blur-[2px] saturate-50 transition-all duration-300" : "transition-all duration-300"}>
                      <UnformSurface components={unformComponents} fallback={SafeFallback} className="gap-6" />
                    </div>
                    <AnimatePresence>
                      {busy && (
                        <motion.div
                          key="generating"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0, transition: { duration: 0.25 } }}
                          className="pointer-events-none absolute inset-0 z-10 overflow-hidden rounded-[28px]"
                          role="status"
                          aria-live="polite"
                        >
                          <div className="unform-sheen absolute inset-0" aria-hidden />
                          <div className="sticky top-24 flex justify-center pt-6">
                            <div className="flex items-center gap-2.5 rounded-full border border-brand/20 bg-paper/90 px-4 py-2 text-sm font-medium text-ink shadow-lg shadow-brand/10 backdrop-blur">
                              <span className="unform-orb h-2.5 w-2.5 rounded-full" aria-hidden />
                              <span>{generatingLabel(lastSent, localePref)}</span>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>
            </LayoutGroup>
          )}
        </main>

        {desktop && (
          <aside className="sticky top-[72px] my-6 h-[calc(100dvh-96px)] sm:my-8" aria-label="Unform lens">
            <div className="surface-card h-full overflow-hidden rounded-[26px] border border-line/80 bg-white/80">{lens}</div>
          </aside>
        )}
      </div>

      {!desktop && (
        <Drawer open={lensOpen} onOpenChange={setLensOpen}>
          <DrawerContent className="bg-porcelain">
            <DrawerTitle className="sr-only">Unform lens</DrawerTitle>
            <div className="max-h-[70vh] overflow-hidden">{lens}</div>
          </DrawerContent>
        </Drawer>
      )}

      <Sheet open={showHistory} onOpenChange={setShowHistory}>
        <SheetContent side="right" className="w-full bg-paper sm:max-w-sm">
          <SheetHeader>
            <SheetTitle className="font-display text-lg">Conversation</SheetTitle>
            <SheetDescription>Your recent turns in this session.</SheetDescription>
          </SheetHeader>
          <div className="overflow-y-auto px-4 pb-6">
            {history.length === 0 && <p className="text-sm text-subtle">Nothing yet.</p>}
            <ol className="space-y-5">
              {history.map((h) => (
                <li key={h.id} className="space-y-1.5 text-sm">
                  <p className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-md bg-brand-soft px-3 py-2 text-ink">{h.you}</p>
                  <p className="px-1 leading-snug text-ink-2">{h.unform}</p>
                  <p className="px-1 font-mono text-[10px] uppercase tracking-wider text-subtle">{h.source === "gemini" ? "Gemini" : h.source === "ui_action" ? "tap" : "rules"}</p>
                </li>
              ))}
            </ol>
          </div>
        </SheetContent>
      </Sheet>

      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-porcelain from-55% via-porcelain/85 to-transparent pt-10">
        <div className={clsx("mx-auto grid max-w-[1440px] gap-8 px-3 sm:px-6 lg:px-8", desktop && "grid-cols-[minmax(0,1fr)_360px]")}>
          <form
            className="pointer-events-auto mx-auto w-full max-w-3xl pb-3 sm:pb-5"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            {errorMessage && (
              <div role="alert" className="mb-2 flex items-center justify-between gap-3 rounded-2xl border border-danger/20 bg-danger-soft px-4 py-2 text-sm text-danger">
                <span>{errorMessage}</span>
                {lastSent && (
                  <Button size="sm" variant="secondary" onClick={() => void submit(lastSent)} disabled={busy}>
                    Retry
                  </Button>
                )}
              </div>
            )}
            <div className="rounded-[28px] border border-line-strong/60 bg-white shadow-[0_18px_48px_-20px_rgba(22,21,28,0.28)] transition-shadow focus-within:border-brand/50 focus-within:shadow-[0_0_0_4px_rgba(91,76,240,0.14),0_18px_48px_-20px_rgba(91,76,240,0.45)]">
              <label htmlFor="utterance" className="flex items-start gap-2 px-4 pt-3 text-[12.5px] leading-snug text-ink-2">
                <Info size={14} aria-hidden className="mt-px shrink-0 text-brand" />
                <span>
                  <strong className="font-semibold text-ink">Focus the input, activate Wispr Flow, speak, then send.</strong>{" "}
                  <a className="text-brand underline decoration-brand/30 underline-offset-2 hover:decoration-brand" href="https://wisprflow.ai/india" target="_blank" rel="noreferrer">
                    Get Flow
                  </a>
                  <span className="hidden text-subtle md:inline"> · No Flow? Typing works as a manual fallback.</span>
                </span>
              </label>
              <div className="flex items-end gap-2 p-2 pl-1">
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
                  className="max-h-40 min-h-12 flex-1 resize-none bg-transparent px-3 py-1.5 text-[17px] leading-snug outline-none placeholder:text-subtle/80 focus-visible:outline-none"
                  aria-describedby="composer-hint"
                  style={{ outline: "none" }}
                />
                <Button type="submit" variant="primary" disabled={busy || !text.trim()} className="h-11 w-11 shrink-0 !px-0 sm:w-auto sm:!px-5" aria-label="Send">
                  {busy ? <span className="pulse-dot h-2 w-2 rounded-full bg-white" aria-hidden /> : <ArrowUp size={18} aria-hidden />}
                  <span className="hidden sm:inline">{busy ? "Working" : "Send"}</span>
                </Button>
              </div>
            </div>
            <p id="composer-hint" className="mt-2 flex flex-wrap items-center justify-between gap-2 px-2 text-[11.5px] text-subtle">
              <span className="hidden sm:inline">Enter to send · Shift+Enter for a new line · Nothing is sent until you press Send.</span>
              {caps?.tts !== "sarvam" && (
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" className="accent-brand" checked={speech.deviceVoice} onChange={(e) => speech.setDeviceVoice(e.target.checked)} />
                  Use device voice (browser TTS, not Sarvam)
                </label>
              )}
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}

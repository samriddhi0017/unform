"use client";
/**
 * Demo Phone Store: a conventional storefront (left) with Unform embedded as
 * a side panel (right). Both talk to the same engine; the panel resumes the
 * browser's cookie session, so it shares state with /experience.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { UnformApiError, type Capabilities, type UiComponent } from "@unform-ai/core";
import { UnformProvider, UnformSurface, useUnform } from "@unform-ai/react";
import { ArrowUpRight, Info, LayoutGrid, Play, RotateCcw, Send, SlidersHorizontal, Smartphone, Sparkles, Square } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { SafeFallback, unformComponents } from "@/src/components/unform/renderers";
import { useSpeech } from "@/src/components/unform/use-speech";
import { Button, Pill } from "@/src/components/unform/ui";
import { Catalog, type StoreProduct } from "./catalog";

export function StoreApp() {
  return (
    <UnformProvider locale="auto">
      <Store />
    </UnformProvider>
  );
}

type Tab = "browse" | "ask";

function ModeBadge({ caps }: { caps: Capabilities | undefined }) {
  if (!caps) return <Pill>Connecting…</Pill>;
  const connected = caps.mode === "connected";
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label="Runtime mode">
      <Pill tone={connected ? "ok" : "warn"}>
        <span className={clsx("h-1.5 w-1.5 rounded-full", connected ? "bg-ok" : "bg-warn")} aria-hidden />
        {connected ? "Connected" : "Local demo"}
      </Pill>
      <span className="hidden md:contents">
        <Pill title="Who turns your words into an intent">{caps.inference === "gemini" ? `Intent: Gemini (${caps.inferenceModel})` : "Intent: rule-based"}</Pill>
      </span>
    </div>
  );
}

function Store() {
  const { snapshot, lastTurn, busy, invokeAction } = useUnform();
  const [tab, setTab] = useState<Tab>("browse");
  const panelScroll = useRef<HTMLDivElement>(null);
  const state = lastTurn?.stateSummary ?? snapshot?.stateSummary;
  const unformListIds = state ? (state.view === "comparison" && state.comparisonIds.length ? state.comparisonIds : state.visibleProductIds) : [];

  const handOff = useCallback(
    async (descriptor: Parameters<typeof invokeAction>[0]) => {
      setTab("ask");
      await invokeAction(descriptor);
      panelScroll.current?.scrollTo({ top: 0 });
    },
    [invokeAction],
  );
  const onAskSelect = (p: StoreProduct) => void handOff({ action: "select_product", input: { productId: p.id } });
  const onAskCompare = (ids: string[]) => void handOff({ action: "compare_products", input: { productIds: ids } });

  return (
    <div className="flex min-h-dvh flex-col bg-porcelain">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ink text-white" aria-hidden>
              <Smartphone size={18} />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[17px] font-bold tracking-tight">Demo Phone Store</p>
              <p className="truncate text-xs text-subtle">
                with{" "}
                <Link href="/" className="font-display font-semibold text-ink hover:underline">
                  unform<span className="text-brand">.</span>
                </Link>{" "}
                embedded
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <ModeBadge caps={snapshot?.capabilities} />
            <Link
              href="/experience"
              className="hidden min-h-9 items-center gap-1 rounded-full px-3 text-sm font-medium text-ink-2 hover:bg-black/5 hover:text-ink sm:inline-flex"
            >
              Full experience <ArrowUpRight size={14} aria-hidden />
            </Link>
          </div>
        </div>
        <p className="border-t border-line bg-warn-soft/60 px-4 py-1.5 text-center text-xs text-ink-2">
          Fictional demo catalog. Prices are not live retailer prices, and checkout is simulated: no payment, no delivery.
        </p>
      </header>

      {/* Mobile: switch between the two interfaces. */}
      <div className="sticky top-0 z-20 border-b border-line bg-porcelain/90 px-4 py-2 backdrop-blur lg:hidden">
        <div className="flex rounded-full bg-black/[0.05] p-1" role="group" aria-label="Store view">
          {(
            [
              ["browse", "Conventional UI", LayoutGrid],
              ["ask", "Ask Unform", Sparkles],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={clsx(
                "flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full text-[15px] font-medium transition-colors",
                tab === id ? (id === "ask" ? "bg-ink text-white shadow-sm" : "bg-paper text-ink shadow-sm") : "text-subtle",
              )}
            >
              <Icon size={16} aria-hidden /> {label}
              {id === "ask" && busy && <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-brand" aria-hidden />}
            </button>
          ))}
        </div>
      </div>

      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_440px] lg:py-6 xl:grid-cols-[minmax(0,1fr)_520px]">
        <div className={clsx(tab === "browse" ? "block" : "hidden", "min-w-0 lg:block")}>
          <ColumnLabel
            icon={<SlidersHorizontal size={15} aria-hidden />}
            kicker="Conventional UI"
            text="The store's own page. Same filters, same grid, for everyone."
          />
          <Catalog busy={busy} unformListIds={unformListIds} onAskSelect={onAskSelect} onAskCompare={onAskCompare} />
        </div>
        <div className={clsx(tab === "ask" ? "block" : "hidden", "min-w-0 lg:block")}>
          <AskPanel scrollRef={panelScroll} />
        </div>
      </div>
    </div>
  );
}

function ColumnLabel({ icon, kicker, text }: { icon: React.ReactNode; kicker: string; text: string }) {
  return (
    <div className="mb-4 hidden items-center gap-2.5 text-sm lg:flex">
      <span className="flex h-7 w-7 items-center justify-center rounded-full border border-line-strong bg-paper text-ink-2">{icon}</span>
      <p>
        <span className="font-semibold">{kicker}</span> <span className="text-subtle">· {text}</span>
      </p>
    </div>
  );
}

const SUGGESTIONS = [
  "Mujhe 20,000 tak ka phone chahiye, battery achhi ho",
  "sirf best wala dikhao",
  "simple karke dikhao, bade akshar mein",
  "list mein dikhao",
  "Pehle aur teesre phone ka comparison dikhao",
];

function describe(components: readonly UiComponent[]): string[] {
  return components.map((c) => {
    const p = (c.props as { presentation?: { layout?: string; density?: string } }).presentation;
    return p ? `${c.type} · ${p.layout}${p.density === "simple" ? " · simple" : ""}` : c.type;
  });
}

function AskPanel({ scrollRef }: { scrollRef: React.RefObject<HTMLDivElement | null> }) {
  const { snapshot, lastTurn, components, speechText, busy, error, sendTurn, reset } = useUnform();
  const sarvam = snapshot?.capabilities.tts === "sarvam";
  const speech = useSpeech({ serverTts: sarvam });
  const [text, setText] = useState("");
  const [lastSent, setLastSent] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const spokenFor = useRef<string | null>(null);
  const hi = (lastTurn?.locale ?? snapshot?.locale) === "hi-IN";

  // Speak each new turn once. speech.speak is a no-op while voice is off, so no /api/tts call is made.
  useEffect(() => {
    if (!lastTurn || spokenFor.current === lastTurn.turnId) return;
    spokenFor.current = lastTurn.turnId;
    void speech.speak(lastTurn.speechText, lastTurn.locale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastTurn]);

  const submit = async (value?: string) => {
    const t = (value ?? text).trim();
    if (!t || busy) return;
    speech.stop();
    setLastSent(t);
    const r = await sendTurn(t);
    if (r) {
      setText("");
      scrollRef.current?.scrollTo({ top: 0 });
    }
    inputRef.current?.focus();
  };

  const errorMessage = !error
    ? null
    : error instanceof UnformApiError && error.code === "revision_conflict"
      ? "This session changed in another tab. I reloaded the latest state; nothing was applied twice. Please send again."
      : error instanceof UnformApiError && error.code === "network"
        ? "Network problem. Your draft and filters are safe on the server. Retry when you are back online."
        : error.message;

  const playing = speech.status === "playing" || speech.status === "loading";
  const shape = describe(components);
  // Fresh session: only the greeting question (or nothing) is on screen, so show what to try.
  const onlyGreeting = components.every((c) => c.type === "clarification") && !lastTurn;

  return (
    <aside
      aria-label="Ask Unform"
      className="flex flex-col overflow-hidden rounded-[26px] border border-ink/80 bg-paper shadow-[0_0_0_6px_rgba(79,59,240,0.06),0_30px_80px_-40px_rgba(21,20,26,0.45)] lg:sticky lg:top-4 lg:h-[calc(100dvh-2rem)]"
    >
      <div className="bg-ink px-4 pb-3 pt-3.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
              <Sparkles size={17} className="text-[#a99dff]" aria-hidden /> Ask Unform
            </h2>
            <p className="text-xs text-white/60">
              Generated from your words · same session as{" "}
              <Link href="/experience" className="underline underline-offset-2 hover:text-white">
                /experience
              </Link>
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-2.5 text-xs font-medium text-white/85 hover:bg-white/10">
              <Switch
                checked={speech.voiceOn}
                onCheckedChange={(on) => speech.setVoiceOn(on)}
                aria-label="Spoken replies"
                className="data-checked:bg-[#7c6cff] data-unchecked:bg-white/25"
              />
              Voice {speech.voiceOn ? "on" : "off"}
            </label>
            <button
              type="button"
              onClick={() => void reset()}
              disabled={busy}
              title="Start a new session (also resets /experience in this browser)"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium text-white/85 hover:bg-white/10 disabled:opacity-50"
            >
              <RotateCcw size={14} aria-hidden /> New
            </button>
          </div>
        </div>
        <div className="mt-2.5 flex min-h-6 flex-wrap items-center gap-1.5 text-[11px]" aria-live="polite">
          <span className="text-white/45">Interface now:</span>
          {shape.length ? (
            shape.map((s, i) => (
              <span key={`${s}-${i}`} className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-white/85">
                {s}
              </span>
            ))
          ) : (
            <span className="font-mono text-white/60">nothing yet, ask for something</span>
          )}
        </div>
      </div>

      <div ref={scrollRef} className="@container min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-busy={busy}>
        {speechText && (
          <div className="flex items-start gap-2 rounded-2xl bg-brand-soft/70 px-4 py-3 text-ink">
            <p className={clsx("flex-1 text-[15px] leading-relaxed", hi && "font-[family-name:var(--font-deva)]")} aria-live="polite">
              {speechText}
            </p>
            {sarvam && speech.voiceOn && (
              <button
                type="button"
                className="rounded-full p-2 text-brand hover:bg-white/60"
                onClick={playing ? speech.stop : speech.replay}
                aria-label={playing ? "Stop speaking" : "Replay spoken response"}
              >
                {playing ? <Square size={15} /> : <Play size={15} />}
              </button>
            )}
          </div>
        )}
        {speech.voiceOn && speech.detail && <p className="text-xs text-subtle">{speech.detail}</p>}
        {speech.voiceOn && snapshot && !sarvam && <p className="text-xs text-subtle">No voice engine is configured in this mode, so replies stay text only.</p>}
        {components.length > 0 && <UnformSurface components={unformComponents} fallback={SafeFallback} />}
        {onlyGreeting && !busy && (
          <div className="rounded-2xl border border-dashed border-line-strong p-5">
            <p className="font-display text-xl font-semibold">Say what you want. The panel becomes that interface.</p>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
              Ask for a budget, a priority, a single best pick, a simpler view or a comparison. Each request can change the layout, not only the results.
            </p>
            <p className="mt-4 text-xs font-medium uppercase tracking-wider text-subtle">Try saying</p>
            <ul className="mt-2 flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => {
                      setText(s);
                      inputRef.current?.focus();
                    }}
                    className="min-h-10 rounded-full border border-line-strong bg-paper px-3.5 text-left text-sm text-ink-2 transition-colors hover:border-ink hover:text-ink"
                  >
                    &ldquo;{s}&rdquo;
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[11px] text-subtle">Tapping a phrase puts it in the input. Nothing is sent until you press Send.</p>
          </div>
        )}
        {lastTurn && (
          <p className="font-mono text-[11px] text-subtle">
            revision {lastTurn.revision} · {lastTurn.inference.source}
            {lastTurn.inference.model ? ` · ${lastTurn.inference.model}` : ""} · {lastTurn.actionTrace.map((t) => `${t.action}:${t.status}`).join(", ") || "no action"}
          </p>
        )}
      </div>

      <form
        className="border-t border-line bg-paper px-3 pb-3 pt-2.5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        {errorMessage && (
          <div role="alert" className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
            <span>{errorMessage}</span>
            {lastSent && (
              <Button size="sm" variant="secondary" onClick={() => void submit(lastSent)} disabled={busy}>
                Retry
              </Button>
            )}
          </div>
        )}
        <label htmlFor="store-utterance" className="mb-1.5 flex items-start gap-1.5 text-[13px] text-ink-2">
          <Info size={14} aria-hidden className="mt-0.5 shrink-0 text-brand" />
          <span>
            <strong>Focus the input, activate Wispr Flow, speak, then send.</strong>
            <span className="text-subtle"> Typing also works as a manual fallback.</span>
          </span>
        </label>
        <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-porcelain p-1.5 transition-colors focus-within:border-brand focus-within:bg-paper">
          <textarea
            id="store-utterance"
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
            placeholder={hi ? "जैसे: 25,000 तक, Samsung नहीं…" : "e.g. Under 25,000, no Samsung, good camera"}
            className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2.5 py-2 text-base leading-snug !outline-none placeholder:text-subtle"
            aria-describedby="store-composer-hint"
          />
          <Button type="submit" variant="primary" disabled={busy || !text.trim()} className="h-11 shrink-0 !px-4" aria-label="Send">
            {busy ? <span className="pulse-dot h-2 w-2 rounded-full bg-white" aria-hidden /> : <Send size={16} aria-hidden />}
            <span>{busy ? "Working" : "Send"}</span>
          </Button>
        </div>
        <p id="store-composer-hint" className="mt-1 text-[11px] text-subtle">
          Enter to send · Shift+Enter for a new line · Nothing is sent until you press Send.
        </p>
      </form>
    </aside>
  );
}

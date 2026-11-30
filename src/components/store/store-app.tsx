"use client";
/**
 * Demo Phone Store: a conventional storefront (left) with Unform embedded as
 * a side panel (right). Both talk to the same engine; the panel resumes the
 * browser's cookie session, so it shares state with /experience.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { UnformApiError } from "@unform-ai/core";
import { UnformProvider, UnformSurface, useUnform } from "@unform-ai/react";
import { Info, LayoutGrid, Play, RotateCcw, Send, Sparkles, Square, Volume2, VolumeX } from "lucide-react";
import { ModeBadge } from "@/src/components/experience/experience-app";
import { SafeFallback } from "@/src/components/unform/renderers";
import { useSpeech } from "@/src/components/unform/use-speech";
import { Button } from "@/src/components/unform/ui";
import { Catalog, type StoreProduct } from "./catalog";
import { panelComponents } from "./compact-grid";

export function StoreApp() {
  return (
    <UnformProvider locale="auto">
      <Store />
    </UnformProvider>
  );
}

type Tab = "browse" | "ask";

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
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-baseline gap-3">
            <span className="text-lg font-bold tracking-tight">Demo Phone Store</span>
            <span className="hidden text-sm text-subtle sm:inline">
              with{" "}
              <Link href="/" className="font-display font-semibold text-ink hover:underline">
                unform<span className="text-brand">.</span>
              </Link>{" "}
              embedded
            </span>
          </div>
          <ModeBadge caps={snapshot?.capabilities} ttsEngine={snapshot?.capabilities.tts === "sarvam" ? "sarvam" : undefined} />
        </div>
        <p className="border-t border-line bg-warn-soft/60 px-4 py-1.5 text-center text-xs text-ink-2">
          Fictional demo catalog. Prices are not live retailer prices, and checkout is simulated: no payment, no delivery.
        </p>
      </header>

      <div className="sticky top-0 z-20 flex border-b border-line bg-paper lg:hidden" role="group" aria-label="Store view">
        {(
          [
            ["browse", "Browse catalog", LayoutGrid],
            ["ask", "Ask Unform", Sparkles],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => setTab(id)}
            className={clsx(
              "flex min-h-12 flex-1 items-center justify-center gap-2 border-b-2 text-[15px] font-medium",
              tab === id ? "border-brand text-ink" : "border-transparent text-subtle",
            )}
          >
            <Icon size={16} aria-hidden /> {label}
            {id === "ask" && busy && <span className="pulse-dot h-1.5 w-1.5 rounded-full bg-brand" aria-hidden />}
          </button>
        ))}
      </div>

      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 flex-1 gap-6 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_500px]">
        <div className={clsx(tab === "browse" ? "block" : "hidden", "lg:block")}>
          <Catalog busy={busy} unformListIds={unformListIds} onAskSelect={onAskSelect} onAskCompare={onAskCompare} />
        </div>
        <div className={clsx(tab === "ask" ? "block" : "hidden", "lg:block")}>
          <AskPanel scrollRef={panelScroll} />
        </div>
      </div>
    </div>
  );
}

function AskPanel({ scrollRef }: { scrollRef: React.RefObject<HTMLDivElement | null> }) {
  const { snapshot, lastTurn, speechText, busy, error, sendTurn, reset } = useUnform();
  const speech = useSpeech({ serverTts: snapshot?.capabilities.tts === "sarvam" });
  const [text, setText] = useState("");
  const [lastSent, setLastSent] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const spokenFor = useRef<string | null>(null);
  const hi = (lastTurn?.locale ?? snapshot?.locale) === "hi-IN";

  // Speak each new turn once (Sarvam when configured; otherwise text only).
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

  return (
    <aside
      aria-label="Ask Unform"
      className="flex flex-col rounded-2xl border border-line-strong bg-paper lg:sticky lg:top-4 lg:h-[calc(100dvh-2rem)] lg:overflow-hidden"
    >
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Sparkles size={18} className="text-brand" aria-hidden /> Ask Unform
          </h2>
          <p className="text-xs text-subtle">
            Adaptive view. Same session as{" "}
            <Link href="/experience" className="underline underline-offset-2 hover:text-ink">
              /experience
            </Link>
            .
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => (speech.muted ? speech.setMuted(false) : (speech.stop(), speech.setMuted(true)))}
            className="flex h-10 w-10 items-center justify-center rounded-full text-ink-2 hover:bg-black/5"
            aria-pressed={speech.muted}
            aria-label={speech.muted ? "Unmute spoken responses" : "Mute spoken responses"}
          >
            {speech.muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
          <Button size="sm" variant="ghost" onClick={() => void reset()} disabled={busy} title="Start a new session (also resets /experience in this browser)">
            <RotateCcw size={15} aria-hidden /> New
          </Button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-busy={busy}>
        {speechText && (
          <div className="flex items-start gap-2 rounded-2xl bg-ink px-4 py-3 text-white">
            <p className={clsx("flex-1 text-[15px] leading-relaxed", hi && "font-[family-name:var(--font-deva)]")} aria-live="polite">
              {speechText}
            </p>
            {snapshot?.capabilities.tts === "sarvam" && (
              <button
                type="button"
                className="rounded-full p-2 hover:bg-white/10"
                onClick={playing ? speech.stop : speech.replay}
                aria-label={playing ? "Stop speaking" : "Replay spoken response"}
              >
                {playing ? <Square size={15} /> : <Play size={15} />}
              </button>
            )}
          </div>
        )}
        {speech.detail && <p className="text-xs text-subtle">{speech.detail}</p>}
        <UnformSurface components={panelComponents} fallback={SafeFallback} />
        {lastTurn && (
          <p className="font-mono text-[11px] text-subtle">
            revision {lastTurn.revision} · {lastTurn.inference.source}
            {lastTurn.inference.model ? ` · ${lastTurn.inference.model}` : ""} · {lastTurn.actionTrace.map((t) => `${t.action}:${t.status}`).join(", ") || "no action"}
          </p>
        )}
      </div>

      <form
        className="sticky bottom-0 rounded-b-2xl border-t border-line bg-paper px-3 py-3"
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
        <div className="flex items-end gap-2 rounded-2xl border border-line-strong bg-porcelain p-1.5 focus-within:border-ink">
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
            className="max-h-32 min-h-11 flex-1 resize-none bg-transparent px-2.5 py-2 text-base leading-snug outline-none placeholder:text-subtle"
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

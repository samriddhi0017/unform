"use client";
/**
 * Spoken output. Primary: Sarvam Bulbul via /api/tts (server-side key).
 * Optional fallback: the browser's speechSynthesis (TTS only, clearly
 * labelled as device voice; availability varies). No speech recognition.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

/* Voice preference: OFF by default, persisted per browser, shared across pages/tabs. */
const VOICE_KEY = "unform.voice";
const listeners = new Set<() => void>();
function readVoice(): boolean {
  try {
    return window.localStorage.getItem(VOICE_KEY) === "on";
  } catch {
    return false;
  }
}
function subscribeVoice(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => e.key === VOICE_KEY && cb();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}
export function setVoicePreference(on: boolean) {
  try {
    window.localStorage.setItem(VOICE_KEY, on ? "on" : "off");
  } catch {
    /* private mode: preference lasts for this page only */
  }
  listeners.forEach((l) => l());
}
export function useVoicePreference(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribeVoice, readVoice, () => false);
  return [on, setVoicePreference];
}

export type VoiceEngine = "sarvam" | "device" | "none";
export type SpeechStatus = "idle" | "loading" | "playing" | "blocked" | "error";

export function useSpeech(opts: { serverTts: boolean }) {
  const [voiceOn, setVoiceOn] = useVoicePreference();
  const muted = !voiceOn;
  const [deviceVoice, setDeviceVoice] = useState(false);
  const [status, setStatus] = useState<SpeechStatus>("idle");
  const [usedEngine, setEngine] = useState<VoiceEngine | null>(null);
  const engine: VoiceEngine = usedEngine ?? (opts.serverTts ? "sarvam" : deviceVoice ? "device" : "none");
  const [detail, setDetail] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const lastRef = useRef<{ text: string; locale: "hi-IN" | "en-IN" } | null>(null);
  const reqRef = useRef(0);
  const fetchAbort = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    reqRef.current++;
    fetchAbort.current?.abort();
    fetchAbort.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setStatus("idle");
  }, []);

  const speakDevice = useCallback((text: string, locale: "hi-IN" | "en-IN") => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setDetail("This browser has no device speech synthesis.");
      setStatus("error");
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale;
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang === locale) ?? window.speechSynthesis.getVoices().find((v) => v.lang.startsWith(locale.slice(0, 2)));
    if (voice) u.voice = voice;
    u.onend = () => setStatus("idle");
    u.onerror = () => setStatus("idle");
    setStatus("playing");
    window.speechSynthesis.speak(u);
  }, []);

  const speak = useCallback(
    async (text: string, locale: "hi-IN" | "en-IN", force = false) => {
      if (!text) return;
      lastRef.current = { text, locale };
      if (muted && !force) return;
      stop();
      const my = ++reqRef.current;
      if (opts.serverTts) {
        setStatus("loading");
        try {
          const controller = new AbortController();
          fetchAbort.current = controller;
          const res = await fetch("/api/tts", {
            method: "POST",
            signal: controller.signal,
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ text: text.slice(0, 500), locale }),
          });
          if (my !== reqRef.current) return;
          if (!res.ok) {
            const j = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
            throw new Error(j?.error?.message ?? `TTS HTTP ${res.status}`);
          }
          const blob = await res.blob();
          if (my !== reqRef.current) return;
          if (urlRef.current) URL.revokeObjectURL(urlRef.current);
          urlRef.current = URL.createObjectURL(blob);
          audioRef.current?.pause();
          const audio = new Audio(urlRef.current);
          audio.onended = () => setStatus("idle");
          audioRef.current = audio;
          setEngine("sarvam");
          setDetail(null);
          try {
            await audio.play();
            setStatus("playing");
          } catch {
            setStatus("blocked");
            setDetail("Browser blocked autoplay. Press Replay to hear it.");
          }
          return;
        } catch (err) {
          if (my !== reqRef.current || (err as Error).name === "AbortError") return;
          setDetail(`Sarvam voice unavailable: ${(err as Error).message}`);
          if (!deviceVoice) {
            setStatus("error");
            return;
          }
        }
      }
      if (deviceVoice) {
        setEngine("device");
        speakDevice(text, locale);
      } else {
        setStatus("idle");
      }
    },
    [muted, opts.serverTts, deviceVoice, stop, speakDevice],
  );

  const replay = useCallback(() => {
    if (lastRef.current) void speak(lastRef.current.text, lastRef.current.locale, true);
  }, [speak]);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const setMuted = useCallback(
    (m: boolean) => {
      if (m) stop();
      setVoiceOn(!m);
    },
    [stop, setVoiceOn],
  );

  return { speak, stop, replay, muted, setMuted, voiceOn, setVoiceOn: (on: boolean) => setMuted(!on), deviceVoice, setDeviceVoice, status, engine, detail };
}

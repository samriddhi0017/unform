"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  createUnformClient,
  UnformApiError,
  type ActionDescriptor,
  type LocalePreference,
  type SessionSnapshot,
  type TurnResponse,
  type UiComponent,
  type UnformClient,
} from "@unform-ai/core";

interface ProviderCommonProps {
  /** Create or resume a session on mount (POST /api/session). Default true. */
  autoStart?: boolean;
  /** Locale preference sent with every session/turn/action request. Default "auto". */
  locale?: LocalePreference;
  children?: ReactNode;
}

/** Pass a ready client, or `baseUrl`/`sessionToken` to let the provider create one. */
export type UnformProviderProps = ProviderCommonProps &
  (
    | { client: UnformClient; baseUrl?: never; sessionToken?: never }
    | { client?: undefined; baseUrl?: string; sessionToken?: string }
  );

export interface UnformContextValue {
  client: UnformClient;
  /** Latest session snapshot (from createSession/getSession/reset). */
  snapshot: SessionSnapshot | null;
  /** Latest turn or action response. */
  lastTurn: TurnResponse | null;
  /** Current UI: the latest turn's components, else the snapshot's. */
  components: UiComponent[];
  /** Current speech text: the latest turn's, else the snapshot's. */
  speechText: string;
  busy: boolean;
  error: Error | null;
  /** Send a natural-language turn. Resolves to null on failure (see `error`). */
  sendTurn(text: string): Promise<TurnResponse | null>;
  /** Invoke a server action from a component's action descriptor. */
  invokeAction(descriptor: Pick<ActionDescriptor, "action"> & Partial<Pick<ActionDescriptor, "input">>): Promise<TurnResponse | null>;
  /** Start a fresh session (POST /api/session with reset: true). */
  reset(): Promise<SessionSnapshot | null>;
}

const UnformContext = createContext<UnformContextValue | null>(null);
const autoStarted = new WeakSet<UnformClient>();

function toError(err: unknown): Error {
  return err instanceof Error ? err : new Error(String(err));
}

export function UnformProvider(props: UnformProviderProps) {
  const { autoStart = true, locale = "auto", children } = props;
  const [client] = useState<UnformClient>(
    () => props.client ?? createUnformClient({ baseUrl: props.baseUrl, sessionToken: props.sessionToken }),
  );
  const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
  const [lastTurn, setLastTurn] = useState<TurnResponse | null>(null);
  const [busy, setBusy] = useState(() => autoStart && !autoStarted.has(client) && !client.state.sessionId);
  const [error, setError] = useState<Error | null>(null);

  const run = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T | null> => {
      setBusy(true);
      setError(null);
      try {
        return await fn();
      } catch (err) {
        const e = toError(err);
        if (e instanceof UnformApiError && e.code === "revision_conflict") {
          // Another tab or request changed the session: reload server state
          // instead of retrying, so nothing is silently overwritten.
          try {
            setSnapshot(await client.getSession());
            setLastTurn(null);
          } catch {
            /* keep the original error */
          }
        }
        setError(e);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [client],
  );

  const startSession = useCallback(
    (reset: boolean) =>
      run(async () => {
        const snap = await client.createSession({ reset, locale });
        setSnapshot(snap);
        setLastTurn(null);
        return snap;
      }),
    [client, run, locale],
  );

  const ensureSession = useCallback(async () => {
    if (client.state.sessionId) return;
    setSnapshot(await client.createSession({ reset: false, locale }));
  }, [client, locale]);

  const sendTurn = useCallback(
    (text: string) =>
      run(async () => {
        await ensureSession();
        const turn = await client.sendTurn(text, { locale });
        setLastTurn(turn);
        return turn;
      }),
    [client, run, ensureSession, locale],
  );

  const invokeAction = useCallback<UnformContextValue["invokeAction"]>(
    (descriptor) =>
      run(async () => {
        await ensureSession();
        const turn = await client.invokeAction(descriptor.action, descriptor.input ?? {}, { locale });
        setLastTurn(turn);
        return turn;
      }),
    [client, run, ensureSession, locale],
  );

  const reset = useCallback(() => startSession(true), [startSession]);

  useEffect(() => {
    // autoStart is an initial-behaviour flag: start at most once per client
    // (also under StrictMode's double effect run). `busy` starts as true.
    if (!autoStart || autoStarted.has(client) || client.state.sessionId) return;
    autoStarted.add(client);
    client
      .createSession({ reset: false, locale })
      .then((snap) => setSnapshot(snap))
      .catch((err: unknown) => setError(toError(err)))
      .finally(() => setBusy(false));
  }, [autoStart, client, locale]);

  const value = useMemo<UnformContextValue>(
    () => ({
      client,
      snapshot,
      lastTurn,
      components: lastTurn?.ui ?? snapshot?.ui ?? [],
      speechText: lastTurn?.speechText ?? snapshot?.speechText ?? "",
      busy,
      error,
      sendTurn,
      invokeAction,
      reset,
    }),
    [client, snapshot, lastTurn, busy, error, sendTurn, invokeAction, reset],
  );

  return <UnformContext.Provider value={value}>{children}</UnformContext.Provider>;
}

/** Access the nearest UnformProvider. Throws if none is mounted. */
export function useUnform(): UnformContextValue {
  const ctx = useContext(UnformContext);
  if (!ctx) throw new Error("useUnform() must be used inside <UnformProvider>");
  return ctx;
}

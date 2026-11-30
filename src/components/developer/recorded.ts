/**
 * Real engine responses recorded from Unform's rule-based engine (Local demo
 * mode) in src/recorded/turns.json. Import only from Server Components so the
 * full file is not shipped to the browser; pass the slices you need as props.
 */
import recorded from "@/src/recorded/turns.json";

export type Json = Record<string, unknown>;

export interface RecordedTurn {
  journey: string;
  /** 0-based index within the journey. */
  index: number;
  transcript: string;
  response: Json & { ui: Json[]; actionTrace: Json[]; revision: number; inference: Json; stateSummary: Json };
}

const journeys = (recorded as unknown as { journeys: { name: string; turns: { transcript: string; response: RecordedTurn["response"] }[] }[] }).journeys;

export const RECORDED_NOTICE = (recorded as unknown as { _notice: string })._notice;
export const RECORDED_FILE = "src/recorded/turns.json";

export function recordedTurn(journey: "hinglish-journey" | "for-parents" | "english", index: number): RecordedTurn {
  const j = journeys.find((x) => x.name === journey);
  const t = j?.turns[index];
  if (!t) throw new Error(`No recorded turn ${journey}[${index}]`);
  return { journey, index, transcript: t.transcript, response: t.response };
}

export function recordedComponent(journey: "hinglish-journey" | "for-parents" | "english", index: number, type: string): { turn: RecordedTurn; payload: Json } {
  const turn = recordedTurn(journey, index);
  const payload = turn.response.ui.find((c) => c.type === type);
  if (!payload) throw new Error(`No ${type} in ${journey}[${index}]`);
  return { turn, payload };
}

export function allRecordedTurns(): RecordedTurn[] {
  return journeys.flatMap((j) => j.turns.map((t, index) => ({ journey: j.name, index, transcript: t.transcript, response: t.response })));
}

/** Label like "hinglish-journey · turn 3". */
export function turnLabel(t: RecordedTurn): string {
  return `${t.journey} · turn ${t.index + 1}`;
}

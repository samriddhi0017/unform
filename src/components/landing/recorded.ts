/**
 * Typed access to real engine responses recorded from Unform's rule-based
 * engine (Local demo mode). Regenerate with:
 *   npx vitest run --config vitest.record.config.ts
 * Nothing here is hand-written UI: the landing page replays these payloads
 * through the same renderers the live app uses.
 */
import recorded from "@/src/recorded/turns.json";

export interface RecordedTrace {
  action: string;
  status: string;
  input?: Record<string, unknown>;
  summary?: string;
}

export interface RecordedComponent {
  id: string;
  type: string;
  props: Record<string, unknown> & {
    presentation?: { layout?: string; density?: string; emphasis?: string[] };
    changes?: { kind: "added" | "removed" | "changed"; label: string }[];
  };
}

export interface RecordedTurn {
  transcript: string;
  response: {
    revision: number;
    locale: "hi-IN" | "en-IN";
    speechText: string;
    ui: RecordedComponent[];
    actionTrace: RecordedTrace[];
    inference: { source: string; intentType?: string; model?: string };
  };
}

export interface RecordedJourney {
  name: string;
  turns: RecordedTurn[];
}

export const journeys = (recorded as unknown as { journeys: RecordedJourney[] }).journeys;

export const journeyLabels: Record<string, string> = {
  "hinglish-journey": "Hinglish journey",
  "for-parents": "For my father",
  english: "English",
};

export function journey(name: string): RecordedJourney {
  const j = journeys.find((x) => x.name === name);
  if (!j) throw new Error(`Recorded journey "${name}" not found`);
  return j;
}

/** Compact, readable one-line JSON for code chips. */
export function compactJson(value: unknown): string {
  return JSON.stringify(value, null, 1)
    .replace(/\n\s*/g, " ")
    .replace(/\[ /g, "[")
    .replace(/ \]/g, "]")
    .replace(/\{ /g, "{")
    .replace(/ \}/g, "}");
}

/** Short human description of a component's presentation hints. */
export function presentationOf(c: RecordedComponent): string[] {
  const p = c.props.presentation;
  if (!p) return [];
  const out: string[] = [];
  if (p.layout) out.push(`layout: ${p.layout}`);
  if (p.density) out.push(`density: ${p.density}`);
  if (p.emphasis?.length) out.push(`emphasis: ${p.emphasis.join(", ")}`);
  return out;
}

export const RECORDED_LABEL = "Recorded from Unform's rule-based engine";

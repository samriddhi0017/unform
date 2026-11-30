import type { ComponentType } from "react";
import type { ActionDescriptor, UiComponentOf, UiComponentType } from "@unform-ai/core";

/** Props every component renderer receives. */
export interface UnformComponentProps<T extends UiComponentType = UiComponentType> {
  component: UiComponentOf<T>;
  /** Send this descriptor's `{ action, input }` to the server (POST /api/action). */
  onAction: (descriptor: ActionDescriptor) => void;
}

/** Custom renderers keyed by component type; unmapped types use the defaults. */
export type UnformComponentMap = {
  [T in UiComponentType]?: ComponentType<UnformComponentProps<T>>;
};

/** Props for the renderer used when a component fails schema validation. */
export interface UnformFallbackProps {
  /** The raw `type` field, or "unknown" if absent. */
  type: string;
  /** First validation error message. */
  error: string;
  /** The raw component payload as received. */
  raw: unknown;
}

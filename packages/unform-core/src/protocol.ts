/**
 * Unform component & turn protocol — schema version 1.
 *
 * Inspired by A2UI-style declarative component payloads. This is NOT an
 * implementation of the A2UI or AG-UI specifications; it is Unform's own
 * versioned JSON contract, validated at runtime with Zod on both ends.
 */
import { z } from "zod";

export const PROTOCOL_VERSION = 1 as const;

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

export const LocaleSchema = z.enum(["en-IN", "hi-IN"]);
export type Locale = z.infer<typeof LocaleSchema>;

export const LocalePreferenceSchema = z.enum(["auto", "en-IN", "hi-IN"]);
export type LocalePreference = z.infer<typeof LocalePreferenceSchema>;

export const ModeSchema = z.enum(["connected", "local"]);
export type Mode = z.infer<typeof ModeSchema>;

const JsonPrimitive = z.union([z.string(), z.number(), z.boolean(), z.null()]);
export const JsonInputSchema = z.record(
  z.string(),
  z.union([JsonPrimitive, z.array(JsonPrimitive)]),
);
export type JsonInput = z.infer<typeof JsonInputSchema>;

/**
 * A typed action descriptor attached to a component. The client never
 * executes anything itself — it sends `{ action, input }` to the server,
 * which validates it against the registered action's input schema.
 */
export const ActionDescriptorSchema = z.object({
  id: z.string().min(1).max(120),
  action: z.string().min(1).max(64),
  label: z.string().min(1).max(80),
  input: JsonInputSchema.default({}),
  style: z.enum(["primary", "secondary", "danger"]).default("secondary"),
  requiresConfirmation: z.boolean().default(false),
});
export type ActionDescriptor = z.infer<typeof ActionDescriptorSchema>;

export const ProductViewSchema = z.object({
  id: z.string(),
  brand: z.string(),
  model: z.string(),
  priceInr: z.number().int().nonnegative(),
  batteryMah: z.number().int().positive(),
  rearCameraMp: z.number().positive(),
  ramGb: z.number().int().positive(),
  storageGb: z.number().int().positive(),
  chipset: z.string(),
  display: z.string(),
  stock: z.number().int().nonnegative(),
  performanceScore: z.number().int().min(0).max(100),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  isDemo: z.literal(true),
  /** 1-based position in the list the user currently sees. */
  position: z.number().int().positive().optional(),
  /** Grounded, deterministic reasons why this product matched. */
  reasons: z.array(z.string()).default([]),
});
export type ProductView = z.infer<typeof ProductViewSchema>;

export const FilterChipSchema = z.object({
  key: z.string(),
  label: z.string(),
});
export type FilterChip = z.infer<typeof FilterChipSchema>;

/* ------------------------------------------------------------------ */
/* Presentation hints                                                   */
/* ------------------------------------------------------------------ */

/** Spec dimensions a renderer can visually emphasise (ordered, most important first). */
export const EmphasisSchema = z.enum(["battery", "camera", "performance", "display", "storage", "price"]);
export type Emphasis = z.infer<typeof EmphasisSchema>;

/**
 * How a result list should be laid out. Chosen by the engine from intent
 * (e.g. "sabse best ek batao" -> spotlight, "simple dikhao" -> simple density),
 * so the same data produces a different interface for a different request.
 */
export const ResultsPresentationSchema = z.object({
  /** spotlight: one hero pick + compact runners-up; grid: cards; list: dense rows. */
  layout: z.enum(["spotlight", "grid", "list"]).default("grid"),
  /** simple: larger type, fewer specs, plain-language labels (accessibility / low digital literacy). */
  density: z.enum(["comfortable", "simple"]).default("comfortable"),
  emphasis: z.array(EmphasisSchema).max(6).default([]),
});
export type ResultsPresentation = z.infer<typeof ResultsPresentationSchema>;

export const ComparisonPresentationSchema = z.object({
  /** bars: visual head-to-head meters; table: full spec table. */
  layout: z.enum(["bars", "table"]).default("table"),
  density: z.enum(["comfortable", "simple"]).default("comfortable"),
  emphasis: z.array(EmphasisSchema).max(6).default([]),
});
export type ComparisonPresentation = z.infer<typeof ComparisonPresentationSchema>;

/** One user-visible change caused by the latest turn (e.g. budget 20k -> 25k). */
export const ChangeSchema = z.object({
  kind: z.enum(["added", "removed", "changed"]),
  label: z.string().max(80),
});
export type Change = z.infer<typeof ChangeSchema>;

/* ------------------------------------------------------------------ */
/* Components (discriminated union on `type`)                          */
/* ------------------------------------------------------------------ */

const base = {
  id: z.string().min(1).max(120),
  actions: z.array(ActionDescriptorSchema).default([]),
};

export const ProductGridSchema = z.object({
  ...base,
  type: z.literal("product_grid"),
  props: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    filters: z.array(FilterChipSchema).default([]),
    products: z.array(ProductViewSchema),
    /** Per-product action descriptors keyed by product id. */
    productActions: z.record(z.string(), z.array(ActionDescriptorSchema)).default({}),
    presentation: ResultsPresentationSchema.default({ layout: "grid", density: "comfortable", emphasis: [] }),
    /** What the latest turn changed in this list (empty on a fresh search). */
    changes: z.array(ChangeSchema).max(8).default([]),
  }),
});

export const ProductCardSchema = z.object({
  ...base,
  type: z.literal("product_card"),
  props: z.object({
    product: ProductViewSchema,
    highlight: z.string().optional(),
  }),
});

export const ComparisonRowSchema = z.object({
  key: z.string(),
  label: z.string(),
  values: z.array(z.string()),
  /** Index of the column that is best for this row, if meaningful. */
  bestIndex: z.number().int().nonnegative().nullable().default(null),
});

export const ComparisonTableSchema = z.object({
  ...base,
  type: z.literal("comparison_table"),
  props: z.object({
    title: z.string(),
    products: z.array(ProductViewSchema).min(2).max(4),
    rows: z.array(ComparisonRowSchema),
    note: z.string().optional(),
    productActions: z.record(z.string(), z.array(ActionDescriptorSchema)).default({}),
    presentation: ComparisonPresentationSchema.default({ layout: "table", density: "comfortable", emphasis: [] }),
    /** Per-row normalised scores 0..1 for bar layouts, keyed by row key, one value per product. */
    scores: z.record(z.string(), z.array(z.number().min(0).max(1))).default({}),
  }),
});

export const ExplanationSchema = z.object({
  ...base,
  type: z.literal("explanation"),
  props: z.object({
    topic: z.string(),
    title: z.string(),
    body: z.string().max(1200),
    source: z.enum(["glossary", "model", "catalog"]),
  }),
});

export const ClarificationSchema = z.object({
  ...base,
  type: z.literal("clarification"),
  props: z.object({
    question: z.string(),
    /** Suggested replies the user can say/dictate or tap (sent as a turn). */
    suggestions: z.array(z.string()).max(6).default([]),
  }),
});

export const OrderSummarySchema = z.object({
  ...base,
  type: z.literal("order_summary"),
  props: z.object({
    confirmationId: z.string(),
    product: ProductViewSchema,
    quantity: z.number().int().positive(),
    unitPriceInr: z.number().int().nonnegative(),
    totalInr: z.number().int().nonnegative(),
    status: z.literal("draft"),
    note: z.string(),
  }),
});

export const ReceiptLineSchema = z.object({
  productId: z.string(),
  brand: z.string(),
  model: z.string(),
  unitPriceInr: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  lineTotalInr: z.number().int().nonnegative(),
});
export type ReceiptLine = z.infer<typeof ReceiptLineSchema>;

export const ReceiptSchema = z.object({
  ...base,
  type: z.literal("receipt"),
  props: z.object({
    orderId: z.string(),
    reference: z.string(),
    lines: z.array(ReceiptLineSchema).min(1),
    totalInr: z.number().int().nonnegative(),
    status: z.literal("simulated"),
    createdAt: z.string(),
    note: z.string(),
  }),
});

export const ErrorComponentSchema = z.object({
  ...base,
  type: z.literal("error"),
  props: z.object({
    code: z.string(),
    message: z.string(),
    retryable: z.boolean().default(false),
  }),
});

/** Full single-item page ("pehle wale ki details dikhao"). Generic spec rows, not phone-specific. */
export const ProductDetailSchema = z.object({
  ...base,
  type: z.literal("product_detail"),
  props: z.object({
    product: ProductViewSchema,
    /** Ordered spec rows; emphasised keys first. */
    specs: z.array(z.object({ key: z.string(), label: z.string(), value: z.string(), emphasised: z.boolean().default(false) })),
    summary: z.string().max(400),
    note: z.string().optional(),
  }),
});

/** The user's own past (simulated) orders, read from the session's order store. */
export const OrderHistorySchema = z.object({
  ...base,
  type: z.literal("order_history"),
  props: z.object({
    title: z.string(),
    orders: z.array(
      z.object({
        orderId: z.string(),
        reference: z.string(),
        lines: z.array(ReceiptLineSchema).min(1),
        totalInr: z.number().int().nonnegative(),
        status: z.literal("simulated"),
        createdAt: z.string(),
      }),
    ),
    emptyText: z.string(),
    note: z.string(),
  }),
});

/** What the engine currently remembers about the user's request (session memory made visible). */
export const PreferenceSummarySchema = z.object({
  ...base,
  type: z.literal("preference_summary"),
  props: z.object({
    title: z.string(),
    items: z.array(
      z.object({
        key: z.string(),
        label: z.string(),
        value: z.string(),
        /** Optional action that removes/changes this preference. */
        removeAction: ActionDescriptorSchema.optional(),
      }),
    ),
    emptyText: z.string(),
  }),
});

/** A menu of things the user can do next, each runnable by voice or tap. Domain-agnostic. */
export const ActionMenuSchema = z.object({
  ...base,
  type: z.literal("action_menu"),
  props: z.object({
    title: z.string(),
    subtitle: z.string().optional(),
    groups: z.array(
      z.object({
        title: z.string(),
        items: z.array(z.object({ label: z.string(), utterance: z.string(), description: z.string().optional() })).max(8),
      }),
    ),
  }),
});

export const UiComponentSchema = z.discriminatedUnion("type", [
  ProductDetailSchema,
  OrderHistorySchema,
  PreferenceSummarySchema,
  ActionMenuSchema,
  ProductGridSchema,
  ProductCardSchema,
  ComparisonTableSchema,
  ExplanationSchema,
  ClarificationSchema,
  OrderSummarySchema,
  ReceiptSchema,
  ErrorComponentSchema,
]);
export type UiComponent = z.infer<typeof UiComponentSchema>;
export type UiComponentType = UiComponent["type"];
export type UiComponentOf<T extends UiComponentType> = Extract<UiComponent, { type: T }>;

export const COMPONENT_TYPES = [
  "product_detail",
  "order_history",
  "preference_summary",
  "action_menu",
  "product_grid",
  "product_card",
  "comparison_table",
  "explanation",
  "clarification",
  "order_summary",
  "receipt",
  "error",
] as const satisfies readonly UiComponentType[];

/**
 * Lenient envelope: a component the client cannot validate is kept as an
 * "unknown" fallback instead of crashing the surface.
 */
export const UiEnvelopeSchema = z.object({
  version: z.literal(PROTOCOL_VERSION),
  components: z.array(z.unknown()),
});

export type ParsedComponent =
  | { ok: true; component: UiComponent }
  | { ok: false; raw: unknown; type: string; error: string };

export function parseComponents(raw: unknown[]): ParsedComponent[] {
  return raw.map((item) => {
    const parsed = UiComponentSchema.safeParse(item);
    if (parsed.success) return { ok: true, component: parsed.data };
    const type =
      item && typeof item === "object" && "type" in item && typeof (item as { type: unknown }).type === "string"
        ? (item as { type: string }).type
        : "unknown";
    return { ok: false, raw: item, type, error: parsed.error.issues[0]?.message ?? "invalid component" };
  });
}

/* ------------------------------------------------------------------ */
/* Session / turn / action wire contracts                              */
/* ------------------------------------------------------------------ */

export const TraceEntrySchema = z.object({
  action: z.string(),
  status: z.enum(["ok", "denied", "error", "skipped"]),
  input: JsonInputSchema.or(z.record(z.string(), z.unknown())).default({}),
  summary: z.string(),
  durationMs: z.number().nonnegative(),
});
export type TraceEntry = z.infer<typeof TraceEntrySchema>;

export const InferenceInfoSchema = z.object({
  /** Who produced the intent: Gemini, or the deterministic rule parser. */
  source: z.enum(["gemini", "rules", "ui_action", "system"]),
  model: z.string().optional(),
  /** Set when Gemini was configured but failed and rules were used instead. */
  fallbackReason: z.string().optional(),
  intentType: z.string().optional(),
  repaired: z.boolean().optional(),
});
export type InferenceInfo = z.infer<typeof InferenceInfoSchema>;

export const DraftSummarySchema = z.object({
  productId: z.string(),
  quantity: z.number().int().positive(),
  unitPriceInr: z.number().int().nonnegative(),
  totalInr: z.number().int().nonnegative(),
});

export const PendingConfirmationSchema = z.object({
  confirmationId: z.string(),
  /** Session revision at which this draft was last changed. */
  draftRevision: z.number().int().nonnegative(),
  productId: z.string(),
  quantity: z.number().int().positive(),
  totalInr: z.number().int().nonnegative(),
});
export type PendingConfirmation = z.infer<typeof PendingConfirmationSchema>;

export const StateSummarySchema = z.object({
  view: z.enum(["welcome", "results", "comparison", "checkout", "receipt", "empty", "detail", "orders", "preferences", "help", "answer"]),
  filters: z.object({
    maxPriceInr: z.number().int().nullable(),
    minPriceInr: z.number().int().nullable(),
    excludedBrands: z.array(z.string()),
    includedBrands: z.array(z.string()),
    minRamGb: z.number().int().nullable(),
    minStorageGb: z.number().int().nullable(),
  }),
  priorities: z.array(z.string()),
  visibleProductIds: z.array(z.string()),
  comparisonIds: z.array(z.string()),
  selectedProductId: z.string().nullable(),
  draft: DraftSummarySchema.nullable(),
  lastOrderReference: z.string().nullable(),
  locale: LocaleSchema,
});
export type StateSummary = z.infer<typeof StateSummarySchema>;

export const RecentTurnSchema = z.object({
  turnId: z.string(),
  transcript: z.string(),
  speechText: z.string(),
  at: z.string(),
  source: z.string(),
});
export type RecentTurn = z.infer<typeof RecentTurnSchema>;

export const CapabilitiesSchema = z.object({
  mode: ModeSchema,
  inference: z.enum(["gemini", "rules"]),
  inferenceModel: z.string().nullable(),
  storage: z.enum(["supabase", "local-file", "memory"]),
  storageDurable: z.boolean(),
  tts: z.enum(["sarvam", "none"]),
  ttsModel: z.string().nullable(),
});
export type Capabilities = z.infer<typeof CapabilitiesSchema>;

export const SessionSnapshotSchema = z.object({
  sessionId: z.string(),
  sessionToken: z.string(),
  revision: z.number().int().nonnegative(),
  mode: ModeSchema,
  capabilities: CapabilitiesSchema,
  speechText: z.string(),
  locale: LocaleSchema,
  ui: z.array(z.unknown()),
  stateSummary: StateSummarySchema,
  pendingConfirmation: PendingConfirmationSchema.nullable(),
  recentTurns: z.array(RecentTurnSchema),
  resumed: z.boolean(),
});
export type SessionSnapshot = Omit<z.infer<typeof SessionSnapshotSchema>, "ui"> & { ui: UiComponent[] };

export const TurnRequestSchema = z.object({
  sessionId: z.string().min(8).max(80),
  turnId: z.string().min(8).max(80),
  expectedRevision: z.number().int().nonnegative(),
  transcript: z.string().max(600),
  locale: LocalePreferenceSchema.default("auto"),
});
export type TurnRequest = z.input<typeof TurnRequestSchema>;

export const ActionRequestSchema = z.object({
  sessionId: z.string().min(8).max(80),
  turnId: z.string().min(8).max(80),
  expectedRevision: z.number().int().nonnegative(),
  action: z.string().min(1).max(64),
  input: JsonInputSchema.default({}),
  locale: LocalePreferenceSchema.default("auto"),
});
export type ActionRequest = z.input<typeof ActionRequestSchema>;

export const TurnResponseSchema = z.object({
  sessionId: z.string(),
  turnId: z.string(),
  revision: z.number().int().nonnegative(),
  mode: ModeSchema,
  locale: LocaleSchema,
  speechText: z.string(),
  ui: z.array(z.unknown()),
  actionTrace: z.array(TraceEntrySchema),
  stateSummary: StateSummarySchema,
  pendingConfirmation: PendingConfirmationSchema.nullable(),
  inference: InferenceInfoSchema,
  /** True when this response was replayed for a duplicate turnId. */
  replayed: z.boolean().default(false),
});
export type TurnResponse = Omit<z.infer<typeof TurnResponseSchema>, "ui"> & { ui: UiComponent[] };

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.enum([
      "bad_request",
      "unauthorized",
      "forbidden",
      "not_found",
      "revision_conflict",
      "rate_limited",
      "unknown_action",
      "action_denied",
      "payload_too_large",
      "storage_unavailable",
      "provider_unavailable",
      "internal",
    ]),
    message: z.string(),
    currentRevision: z.number().int().optional(),
    retryable: z.boolean().default(false),
  }),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;
export type ApiErrorCode = ApiError["error"]["code"];

/** Public description of a registered server action (no handler). */
export const ActionInfoSchema = z.object({
  name: z.string(),
  description: z.string(),
  permission: z.enum(["read", "session_write", "order_commit"]),
  requiresConfirmation: z.boolean(),
  exposedToUi: z.boolean(),
  inputJsonSchema: z.unknown(),
});
export type ActionInfo = z.infer<typeof ActionInfoSchema>;

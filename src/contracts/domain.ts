/**
 * Server-side domain contracts: catalog product, session state, intent,
 * orders. Wire-level UI/turn contracts live in @unform-ai/core.
 */
import { z } from "zod";
import { LocaleSchema, PendingConfirmationSchema, type UiComponent } from "@unform-ai/core";

/* ----------------------------- Catalog ----------------------------- */

export const ProductSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]{3,40}$/),
  brand: z.string().min(1),
  model: z.string().min(1),
  priceInr: z.number().int().nonnegative(),
  batteryMah: z.number().int().positive(),
  rearCameraMp: z.number().positive(),
  frontCameraMp: z.number().positive(),
  ramGb: z.number().int().positive(),
  storageGb: z.number().int().positive(),
  chipset: z.string().min(1),
  display: z.string().min(1),
  refreshRateHz: z.number().int().positive(),
  fiveG: z.boolean(),
  stock: z.number().int().nonnegative(),
  /**
   * Qualitative demo performance score 0–100, assigned by the Unform team
   * from chipset tier for demonstration. NOT a real benchmark result.
   */
  performanceScore: z.number().int().min(0).max(100),
  accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  isDemo: z.literal(true),
});
export type Product = z.infer<typeof ProductSchema>;

/* ------------------------------ Intent ----------------------------- */

export const PRIORITIES = ["battery", "camera", "performance", "display", "storage", "price"] as const;
export const PrioritySchema = z.enum(PRIORITIES);
export type Priority = z.infer<typeof PrioritySchema>;

export const ProductRefSchema = z.discriminatedUnion("kind", [
  /** 1-based position in what the user currently sees; -1 means "last". */
  z.object({ kind: z.literal("ordinal"), index: z.number().int().min(-1).max(12) }),
  z.object({ kind: z.literal("id"), productId: z.string().max(40) }),
  z.object({ kind: z.literal("name"), text: z.string().max(80) }),
]);
export type ProductRef = z.infer<typeof ProductRefSchema>;

const FilterPatchSchema = z.object({
  maxPriceInr: z.number().int().positive().max(1_000_000).nullable().optional(),
  minPriceInr: z.number().int().nonnegative().max(1_000_000).nullable().optional(),
  excludeBrands: z.array(z.string().max(30)).max(10).optional(),
  includeBrands: z.array(z.string().max(30)).max(10).optional(),
  /** Brands to remove from the exclusion list ("Samsung bhi dikhao"). */
  unexcludeBrands: z.array(z.string().max(30)).max(10).optional(),
  minRamGb: z.number().int().positive().max(64).nullable().optional(),
  minStorageGb: z.number().int().positive().max(2048).nullable().optional(),
  priorities: z.array(PrioritySchema).max(6).optional(),
});
export type FilterPatch = z.infer<typeof FilterPatchSchema>;

export const IntentSchema = z.discriminatedUnion("type", [
  /** A fresh search; replaces previous constraints with those stated. */
  z.object({ type: z.literal("search"), filters: FilterPatchSchema }),
  /** Modify current constraints; everything unstated is preserved. */
  z.object({ type: z.literal("update_filters"), filters: FilterPatchSchema }),
  z.object({ type: z.literal("compare"), refs: z.array(ProductRefSchema).min(2).max(4) }),
  z.object({ type: z.literal("explain"), topic: z.string().max(60), question: z.string().max(300) }),
  /** Choose one product; optional quantity in the same breath ("yahi wala, do chahiye"). */
  z.object({ type: z.literal("select"), ref: ProductRefSchema, quantity: z.number().int().min(1).max(20).optional() }),
  /** "Help me choose" / "which is better for battery": a decision aid over the current results. */
  z.object({ type: z.literal("decide"), attribute: PrioritySchema.optional() }),
  /** "Aur options dikhao", "show me more": browse more of the matching results. */
  z.object({ type: z.literal("explore") }),
  z.object({ type: z.literal("update_quantity"), quantity: z.number().int().min(1).max(20) }),
  z.object({ type: z.literal("prepare_checkout") }),
  /** Open one item's full detail page. */
  z.object({ type: z.literal("show_product"), ref: ProductRefSchema }),
  /** "Mera order dikhao", "open my orders", "pichla order kya tha". */
  z.object({ type: z.literal("show_orders") }),
  /** "Maine kya bola tha", "mera budget kya hai", "my filters". */
  z.object({ type: z.literal("show_preferences") }),
  /** "Kya kar sakte ho", "help", greetings: show what is possible. */
  z.object({ type: z.literal("help") }),
  /** "Wapas jao", "results dikhao", "checkout kholo". */
  z.object({ type: z.literal("navigate"), to: z.enum(["results", "comparison", "checkout", "home"]) }),
  /** Change only how things are shown ("simple karke dikhao", "list mein", "sirf best wala"). */
  z.object({
    type: z.literal("set_presentation"),
    layout: z.enum(["spotlight", "grid", "list"]).optional(),
    density: z.enum(["comfortable", "simple"]).optional(),
    comparisonLayout: z.enum(["bars", "table"]).optional(),
  }),
  /** Explicit "yes"/confirm. Engine resolves against the pending question. */
  z.object({ type: z.literal("confirm") }),
  /** Explicit "no"/cancel. */
  z.object({ type: z.literal("cancel") }),
  z.object({
    type: z.literal("clarify"),
    reason: z.enum(["empty", "ambiguous_amount", "ambiguous_reference", "unsupported", "incomplete", "off_topic"]),
    question: z.string().max(300).optional(),
    /** For ambiguous_amount: the interpreted candidate value in INR. */
    candidateInr: z.number().int().positive().optional(),
    /** For ambiguous_amount: full filter patch to apply if the user says yes. */
    pendingPatch: FilterPatchSchema.optional(),
  }),
]);
export type Intent = z.infer<typeof IntentSchema>;
export type IntentType = Intent["type"];

/** Optional interface preferences inferred from how the user asked. */
export const PresentationPrefSchema = z.object({
  layout: z.enum(["spotlight", "grid", "list"]).optional(),
  density: z.enum(["comfortable", "simple"]).optional(),
  comparisonLayout: z.enum(["bars", "table"]).optional(),
});
export type PresentationPref = z.infer<typeof PresentationPrefSchema>;

export const IntentEnvelopeSchema = z.object({
  intent: IntentSchema,
  presentation: PresentationPrefSchema.optional(),
  /** Language the user spoke/wrote in. */
  locale: LocaleSchema,
  /** For explain intents, a model-written grounded answer (optional). */
  answer: z.string().max(900).optional(),
});
export type IntentEnvelope = z.infer<typeof IntentEnvelopeSchema>;

/* ------------------------------ State ------------------------------ */

export const FiltersSchema = z.object({
  maxPriceInr: z.number().int().nullable(),
  minPriceInr: z.number().int().nullable(),
  excludedBrands: z.array(z.string()),
  includedBrands: z.array(z.string()),
  minRamGb: z.number().int().nullable(),
  minStorageGb: z.number().int().nullable(),
});
export type Filters = z.infer<typeof FiltersSchema>;

export const PendingQuestionSchema = z.discriminatedUnion("kind", [
  /** "Did you mean ₹25,000?" — yes applies the patch. */
  z.object({ kind: z.literal("confirm_amount"), patch: FilterPatchSchema, mode: z.enum(["search", "update_filters"]) }),
  /** No results: ask permission before widening criteria. */
  z.object({ kind: z.literal("widen"), patch: FilterPatchSchema, description: z.string() }),
]);
export type PendingQuestion = z.infer<typeof PendingQuestionSchema>;

export const DraftSchema = z.object({
  productId: z.string(),
  quantity: z.number().int().positive(),
  unitPriceInr: z.number().int().nonnegative(),
});
export type Draft = z.infer<typeof DraftSchema>;

export const LastOrderSchema = z.object({
  lines: z.array(
    z.object({
      productId: z.string(),
      brand: z.string(),
      model: z.string(),
      unitPriceInr: z.number().int().nonnegative(),
      quantity: z.number().int().positive(),
      lineTotalInr: z.number().int().nonnegative(),
    }),
  ),
  orderId: z.string(),
  reference: z.string(),
  confirmationId: z.string(),
  totalInr: z.number().int(),
  createdAt: z.string(),
});

export const ViewSchema = z.enum(["welcome", "results", "comparison", "checkout", "receipt", "empty", "detail", "orders", "preferences", "help", "answer"]);
export type View = z.infer<typeof ViewSchema>;

export const SessionStateSchema = z.object({
  schemaVersion: z.literal(1),
  view: ViewSchema,
  filters: FiltersSchema,
  priorities: z.array(PrioritySchema),
  /** Ordered IDs of the result cards currently shown (ordinal resolution). */
  visibleProductIds: z.array(z.string()),
  comparisonIds: z.array(z.string()),
  selectedProductId: z.string().nullable(),
  /** Product shown on the detail page (view "detail"). */
  detailProductId: z.string().nullable().default(null),
  /** View to return to from orders/preferences/help/detail/answer. */
  previousView: ViewSchema.nullable().default(null),
  draft: DraftSchema.nullable(),
  pendingConfirmation: PendingConfirmationSchema.nullable(),
  pendingQuestion: PendingQuestionSchema.nullable(),
  lastOrder: LastOrderSchema.nullable(),
  /** Most recent explanation shown alongside the current view (cleared on next view change). */
  explanation: z
    .object({ topic: z.string(), title: z.string(), body: z.string(), source: z.enum(["glossary", "model", "catalog"]) })
    .nullable(),
  /** Last clarification/notice shown (cleared on next turn). */
  notice: z.object({ question: z.string(), suggestions: z.array(z.string()) }).nullable(),
  locale: LocaleSchema,
  recentTurns: z
    .array(z.object({ turnId: z.string(), transcript: z.string(), speechText: z.string(), at: z.string(), source: z.string() }))
    .max(12),
  lastSpeechText: z.string(),
  /** Persisted interface preferences (kept until the user asks otherwise). */
  presentation: z
    .object({
      layout: z.enum(["spotlight", "grid", "list"]).default("grid"),
      density: z.enum(["comfortable", "simple"]).default("comfortable"),
      comparisonLayout: z.enum(["bars", "table"]).nullable().default(null),
      /** How many matching results are shown (6 normally, 12 while exploring). */
      limit: z.number().int().min(1).max(12).default(6),
    })
    .default({ layout: "grid", density: "comfortable", comparisonLayout: null, limit: 6 }),
  /** Changes made by the latest turn, shown as a diff on the results. */
  lastChanges: z.array(z.object({ kind: z.enum(["added", "removed", "changed"]), label: z.string() })).default([]),
});
export type SessionState = z.infer<typeof SessionStateSchema>;

export interface SessionRecord {
  id: string;
  revision: number;
  state: SessionState;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------ Orders ----------------------------- */

export const OrderLineSchema = z.object({
  productId: z.string(),
  brand: z.string(),
  model: z.string(),
  unitPriceInr: z.number().int().nonnegative(),
  quantity: z.number().int().positive(),
  lineTotalInr: z.number().int().nonnegative(),
});

export const OrderRecordSchema = z.object({
  id: z.string().uuid(),
  sessionId: z.string(),
  confirmationId: z.string(),
  reference: z.string(),
  lines: z.array(OrderLineSchema).min(1),
  totalInr: z.number().int().nonnegative(),
  status: z.literal("simulated"),
  createdAt: z.string(),
});
export type OrderRecord = z.infer<typeof OrderRecordSchema>;

export interface StoredTurn {
  sessionId: string;
  turnId: string;
  revision: number;
  /** Full serialized TurnResponse so a retried turnId replays exactly. */
  response: unknown;
  createdAt: string;
}

export type { UiComponent };

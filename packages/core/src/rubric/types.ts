import { z } from "zod";

export const RubricLevelSchema = z.object({
  score: z.number(),
  description: z.string(),
});

export const RubricCriterionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  weight: z.number().default(1),
  checkpointId: z.string().optional(),
  levels: z.array(RubricLevelSchema).min(1),
});

export const PassRuleSchema = z.object({
  minOverall: z.number().optional(),
  requireNoZeros: z.boolean().optional(),
  requiredCriterionIds: z.array(z.string()).optional(),
});

export const RubricSchema = z.object({
  scaleMin: z.number().default(1),
  scaleMax: z.number().default(5),
  criteria: z.array(RubricCriterionSchema).min(1),
  passRule: PassRuleSchema.optional(),
});

export type Rubric = z.infer<typeof RubricSchema>;
export type RubricCriterion = z.infer<typeof RubricCriterionSchema>;

export const CriterionScoreSchema = z.object({
  criterionId: z.string(),
  score: z.number(),
  evidenceIds: z.array(z.string()).default([]),
  /** Matched rubric level description for this score. */
  levelDescription: z.string().optional(),
  /** Short why for this score (coach prose). */
  rationale: z.string().optional(),
  /** Prefer verbatim transcript snippets. */
  evidenceQuotes: z.array(z.string()).default([]),
  /** Optional per-criterion improvement tip (often collapsed in UI). */
  improvement: z.string().optional(),
  /**
   * @deprecated Prefer `rationale`. Kept for export back-compat; may mirror rationale.
   */
  feedback: z.string().optional(),
});

export const RubricPartialResultSchema = z.object({
  checkpointId: z.string(),
  criteria: z.array(CriterionScoreSchema),
  at: z.number(),
});

export const RubricResultSchema = z.object({
  overall: z.number(),
  passed: z.boolean(),
  criteria: z.array(CriterionScoreSchema),
  partials: z.array(RubricPartialResultSchema).default([]),
  /** One-line coach summary of the attempt. */
  summary: z.string().optional(),
  /** Up to two strengths (criterion names or short phrases). */
  strengths: z.array(z.string()).default([]),
  /** Criterion id to focus on next. */
  priorityCriterionId: z.string().optional(),
  /** One concrete next move for the learner. */
  tryNext: z.string().optional(),
  /** Attempt ran with ui.showHints enabled (practice and assessment). */
  hintsEnabled: z.boolean().default(false),
  /** Learner revealed at least one checkpoint hint. Scores are unchanged either way. */
  hintsUsed: z.boolean().default(false),
  /** Checkpoint ids whose hints were revealed. */
  hintsShown: z.array(z.string()).default([]),
});

export type CriterionScore = z.infer<typeof CriterionScoreSchema>;
export type RubricPartialResult = z.infer<typeof RubricPartialResultSchema>;
export type RubricResult = z.infer<typeof RubricResultSchema>;

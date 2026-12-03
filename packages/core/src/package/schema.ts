import { z } from "zod";
import { CheckpointSchema } from "../checkpoints/types.js";
import { RubricSchema } from "../rubric/types.js";

export const SessionModeSchema = z.enum(["practice", "assessment"]);
export type SessionMode = z.infer<typeof SessionModeSchema>;

export const CharacterSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  persona: z.string(),
  hiddenFacts: z.array(z.string()).default([]),
});

export const ModeOverrideFieldsSchema = z.object({
  persona: z.string().optional(),
  instructions: z.string().optional(),
});

export const ModeOverridesSchema = z.object({
  practice: ModeOverrideFieldsSchema.optional(),
  assessment: ModeOverrideFieldsSchema.optional(),
});

export const ScenarioSchema = z.object({
  context: z.string(),
  goals: z.array(z.string()).default([]),
  constraints: z.array(z.string()).default([]),
  timeLimitSec: z.number().optional(),
  /** Assessment turn cap; runtime defaults to 12 when unset in assessment. */
  maxLearnerTurns: z.number().int().positive().optional(),
});

/** First beat after Start — usually the NPC so the learner is not staring at an empty room. */
export const OpeningSchema = z.object({
  speaker: z.enum(["npc", "learner"]),
  text: z.string().min(1),
  /** Short cue shown to the learner after the opening (e.g. "You're the AE. Open the call."). */
  learnerCue: z.string().optional(),
});

export const RoleplayPackageSchema = z.object({
  id: z.string(),
  title: z.string(),
  locale: z.string().default("en"),
  methodologySlug: z.string().optional(),
  methodologyVersion: z.string().optional(),
  supportedModes: z
    .array(SessionModeSchema)
    .min(1)
    .default(["practice", "assessment"]),
  modeOverrides: ModeOverridesSchema.optional(),
  scenario: ScenarioSchema,
  characters: z.array(CharacterSchema).min(1),
  checkpoints: z.array(CheckpointSchema).default([]),
  rubric: RubricSchema,
  instructions: z.string().optional(),
  opening: OpeningSchema.optional(),
});

export type RoleplayPackage = z.infer<typeof RoleplayPackageSchema>;
export type Character = z.infer<typeof CharacterSchema>;
export type Opening = z.infer<typeof OpeningSchema>;
export type ModeOverrides = z.infer<typeof ModeOverridesSchema>;

/** Default assessment learner-turn cap when package omits scenario.maxLearnerTurns. */
export const DEFAULT_ASSESSMENT_MAX_LEARNER_TURNS = 12;

export function validateRoleplayPackage(input: unknown): RoleplayPackage {
  return RoleplayPackageSchema.parse(input);
}

export function packageSupportsMode(
  pkg: RoleplayPackage,
  mode: SessionMode,
): boolean {
  return pkg.supportedModes.includes(mode);
}

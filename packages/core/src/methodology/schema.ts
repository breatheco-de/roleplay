import { z } from "zod";
import { CheckpointSchema } from "../checkpoints/types.js";
import { RubricSchema } from "../rubric/types.js";
import type { RoleplayPackage } from "../package/schema.js";
import { RoleplayPackageSchema } from "../package/schema.js";

export const MethodologyTemplateSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  version: z.string(),
  skillDomain: z.string().optional(),
  industry: z.string().optional(),
  rubricPreset: RubricSchema,
  checkpointPresets: z.array(CheckpointSchema).default([]),
  promptHints: z.string(),
  hiddenFactPatterns: z.array(z.string()).default([]),
  scenarioScaffold: z
    .object({
      context: z.string().optional(),
      goals: z.array(z.string()).optional(),
      constraints: z.array(z.string()).optional(),
    })
    .optional(),
});

export type MethodologyTemplate = z.infer<typeof MethodologyTemplateSchema>;

export type ApplyMethodologyOptions = {
  /** When true, overwrite rubric/checkpoints/instructions from template. */
  overwrite?: boolean;
};

/**
 * Copies template fields into a package. With overwrite=false, only fills empty sections.
 * Authoring UIs should confirm before overwrite=true.
 */
export function applyMethodologyTemplate(
  template: MethodologyTemplate,
  partial: Partial<RoleplayPackage> & Pick<RoleplayPackage, "id" | "title">,
  options: ApplyMethodologyOptions = { overwrite: true },
): RoleplayPackage {
  const overwrite = options.overwrite !== false;
  const existing = partial as Partial<RoleplayPackage>;

  const rubric =
    overwrite || !existing.rubric ? template.rubricPreset : existing.rubric;
  const checkpoints =
    overwrite || !existing.checkpoints?.length
      ? template.checkpointPresets
      : existing.checkpoints;
  const instructions =
    overwrite || !existing.instructions
      ? template.promptHints
      : existing.instructions;

  const scenario = {
    context:
      existing.scenario?.context ??
      template.scenarioScaffold?.context ??
      "Roleplay scenario",
    goals: existing.scenario?.goals ?? template.scenarioScaffold?.goals ?? [],
    constraints:
      existing.scenario?.constraints ?? template.scenarioScaffold?.constraints ?? [],
    timeLimitSec: existing.scenario?.timeLimitSec,
    maxLearnerTurns: existing.scenario?.maxLearnerTurns,
  };

  const characters =
    existing.characters?.length ?
      existing.characters
    : [
        {
          id: "npc-1",
          name: "Counterpart",
          role: "counterpart",
          persona: "A professional counterpart in this scenario.",
          hiddenFacts: template.hiddenFactPatterns,
        },
      ];

  return RoleplayPackageSchema.parse({
    id: partial.id,
    title: partial.title,
    locale: existing.locale ?? "en",
    methodologySlug: template.slug,
    methodologyVersion: template.version,
    supportedModes: existing.supportedModes ?? ["practice", "assessment"],
    modeOverrides: existing.modeOverrides,
    scenario,
    characters,
    checkpoints,
    rubric,
    instructions,
  });
}

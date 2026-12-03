# Reference: methodologies and fixtures

Schemas of record:

- Methodology: `packages/core/src/methodology/schema.ts` (`MethodologyTemplateSchema`, `applyMethodologyTemplate`)
- Package: `packages/core/src/package/schema.ts` (`RoleplayPackageSchema`)
- Rubric: `packages/core/src/rubric/types.ts`
- Checkpoints: `packages/core/src/checkpoints/types.ts`

LearnPack fence / mount: [docs/learnpack-assessment-component.md](../../../docs/learnpack-assessment-component.md).

## MethodologyTemplate fields

| Field | Required | Notes |
|-------|----------|--------|
| `id` | yes | Usually same as `slug` |
| `slug` | yes | Stable key; copied into package as `methodologySlug` |
| `name` | yes | Display name |
| `version` | yes | Semver string; copied as `methodologyVersion` |
| `skillDomain` | no | e.g. `sales`, `interview` |
| `industry` | no | e.g. `b2b` |
| `rubricPreset` | yes | Full `Rubric` (`scaleMin`/`scaleMax`, `criteria`, optional `passRule`) |
| `checkpointPresets` | yes (default `[]`) | Checkpoints with `criterionIds` |
| `promptHints` | yes | Becomes package `instructions` when applied |
| `hiddenFactPatterns` | yes (default `[]`) | Seed for default NPC `hiddenFacts` |
| `scenarioScaffold` | no | Optional `context` / `goals` / `constraints` defaults |

`applyMethodologyTemplate(template, { id, title }, { overwrite })` copies template into a `RoleplayPackage`. Authoring UIs should confirm before `overwrite: true`. There is no CLI that runs this today — fixtures are usually hand-authored from the template.

## RoleplayPackage fields

| Field | Required | Notes |
|-------|----------|--------|
| `id` | yes | Stable package id (fixture filename stem) |
| `title` | yes | Learner-facing title |
| `locale` | default `en` | |
| `methodologySlug` | no | Provenance only; player does not branch on it |
| `methodologyVersion` | no | Provenance only |
| `scenario` | yes | `context`, `goals`, `constraints`, optional `timeLimitSec` |
| `characters` | yes (min 1) | `id`, `name`, `role`, `persona`, `hiddenFacts` |
| `checkpoints` | default `[]` | Inlined; must match rubric criterion ids |
| `rubric` | yes | Inlined full rubric |
| `instructions` | no | NPC system-facing behavior |
| `opening` | no | Prefer set: `speaker` (`npc`\|`learner`), `text`, optional `learnerCue` |

## Criterion ↔ checkpoint alignment

1. Every `checkpoints[].criterionIds[]` entry must exist as `rubric.criteria[].id`.
2. When a criterion has `checkpointId`, it should match the checkpoint that lists that criterion (or be omitted for cross-cutting criteria such as SPIN `no_premature_pitch`).
3. Progressive scoring grades criteria tied to a completed checkpoint via `rubric:partial`; final merge covers the rest.

## Semantics: instructions vs scenario vs hiddenFacts

| Surface | Audience | Purpose |
|---------|----------|---------|
| `scenario.context` / `goals` / `constraints` | Learner | What the exercise is and what success looks like |
| `instructions` | NPC / model | How the counterpart behaves, what to withhold, what to reward |
| `characters[].hiddenFacts` | NPC only | Facts revealed only when the learner earns them |
| `opening.text` | First beat | Usually NPC so the room is not empty |
| `opening.learnerCue` | Learner | Short cue after the opening |

## SPIN worked mapping

Template: `packages/methodologies/spin/v1.json` → fixture: `packages/fixtures/spin-discovery.json`.

| Template field | Fixture field | SPIN example |
|----------------|---------------|--------------|
| `slug` / `version` | `methodologySlug` / `methodologyVersion` | `spin` / `1.0.0` |
| `rubricPreset` | `rubric` | Same criteria ids: `situation_restraint`, `problem`, `implication`, `need_payoff`, `no_premature_pitch` |
| `checkpointPresets` | `checkpoints` | `discovery` → situation/problem/implication; `next_step` → need_payoff |
| `promptHints` | `instructions` | Expanded into Alex Rivera NPC voice |
| `hiddenFactPatterns` | `characters[0].hiddenFacts` | Concrete overtime %, competitor, CFO, budget |
| `scenarioScaffold` | `scenario` | Ops VP cold call with concrete company and goals |
| (none) | `opening` | NPC: “I've got about five minutes…” + learner cue |
| (none) | `id` / `title` | `spin-discovery` / titled exercise |

After writing the fixture JSON, register it in `apps/embed/lib/devPackages.ts` (import + `DEV_PACKAGES` entry with `skillDomain: "sales"` for SPIN-like sales content).

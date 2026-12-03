---
name: roleplay-add-methodology-or-fixture
description: >-
  Add or update roleplay MethodologyTemplates and RoleplayPackage fixtures
  (SPIN, MEDDIC, STAR, or new slugs), including rubric/checkpoint authoring and
  localhost picker registration. Use when creating methodologies under
  packages/methodologies, fixtures under packages/fixtures, RoleplayPackage JSON,
  rubric criteria, checkpoints, or LearnPack roleplay package content.
---

# Add methodology or fixture

## Concepts

Three artifacts (player never `switch`es on methodology):

| Artifact | Role | Path |
|----------|------|------|
| **MethodologyTemplate** | Authoring preset | `packages/methodologies/<slug>/vN.json` |
| **RoleplayPackage** (fixture) | Play-time source of truth | `packages/fixtures/<id>.json` |
| **RoleplayConfig** | How the player runs | `defineConfig` — not content |

Schemas: `packages/core/src/methodology/schema.ts`, `packages/core/src/package/schema.ts`.

Field tables and SPIN mapping: [reference.md](reference.md).

## Locked policies

- Fixtures are **frozen copies**. Updating a methodology does **not** auto-update fixtures.
- Breaking rubric/checkpoint meaning → new `v2.json` (do not silently rewrite `v1`).
- Localhost picker: **manual** entry in `apps/embed/lib/devPackages.ts` (no auto-scan).
- LearnPack example under `examples/` only when the user asks or is shipping that course.

## Quality bar

Match completeness of `packages/methodologies/spin/v1.json` + `packages/fixtures/spin-discovery.json`. Do **not** copy thin MEDDIC/STAR stubs as the bar for new content.

## Workflow: new methodology

1. Add `packages/methodologies/<slug>/v1.json` matching `MethodologyTemplateSchema` (`id`, `slug`, `name`, `version`, `rubricPreset`, `checkpointPresets`, `promptHints`, `hiddenFactPatterns`, optional `scenarioScaffold` / `skillDomain` / `industry`).
2. Align `checkpointPresets[].criterionIds` with `rubricPreset.criteria[].id` (and optional `criteria[].checkpointId`).
3. If shipping a playable demo, also add a fixture (next section).
4. Do **not** change player, FSM, or `/api/*` for content-only work.

## Workflow: new fixture

1. Add `packages/fixtures/<package-id>.json` matching `RoleplayPackageSchema`.
2. Set `methodologySlug` / `methodologyVersion` to the template used.
3. **Inline** full `rubric` + `checkpoints` (runtime does not load methodology JSON).
4. Fill concrete `scenario`, `characters` (with `hiddenFacts`), `instructions`; prefer `opening`.
5. Register in `apps/embed/lib/devPackages.ts`: import JSON, append `DEV_PACKAGES` entry (`id`, `title`, `methodologySlug`, `skillDomain`, `package`).
6. LearnPack sample under `examples/` only per locked policy above (fence + package JSON). See [docs/learnpack-assessment-component.md](../../../docs/learnpack-assessment-component.md).

## Hard rules

- Fixture must stand alone; play-time uses package fields only.
- `instructions` = NPC system behavior; `scenario.context` / `goals` / `constraints` = learner-facing; `hiddenFacts` withheld until earned.
- Criterion ↔ checkpoint IDs must stay consistent.
- Content-only: no LiveKit/config/player methodology branches.

## Verify

1. `pnpm test`
2. `pnpm build`
3. Tell the user to check the live app: `pnpm --filter @breatheco-de/roleplay-embed dev` — new fixture appears in the localhost picker.

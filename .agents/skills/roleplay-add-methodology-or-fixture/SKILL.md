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
4. Fill concrete `scenario`, `characters` (with `hiddenFacts`), `instructions`; prefer a warm `opening` (see below).
5. If Spanish UI matters, add `openingText` / `learnerCue` (and usually context/goals) under `packages/player/src/i18n/content/packages.es.ts` for that package `id`.
6. Register in `apps/embed/lib/devPackages.ts`: import JSON, append `DEV_PACKAGES` entry (`id`, `title`, `methodologySlug`, `skillDomain`, `package`).
7. LearnPack sample under `examples/` only per locked policy above (fence + package JSON). See [docs/learnpack-assessment-component.md](../../../docs/learnpack-assessment-component.md).

## Package template variables

Runtime replaces these in dialogue/prompt fields (opening, learnerCue, scenario strings, `instructions`, `persona`, `modeOverrides`). **Not** in rubric, checkpoints, ids, or `hiddenFacts`.

| Token | Source |
|-------|--------|
| `{{learnerName}}` | BreatheCode display name / host prop |
| `{{learnerFirstName}}` | First word of learner name |
| `{{npcName}}` | `characters[0].name` |

- Allowlist only — unknown `{{…}}` fail `pnpm check:templates` / pre-commit / vitest scan.
- No real learner name → vocative omitted (never “Hi You”).
- Use `{{learnerFirstName}}` in openings/`instructions` only when the NPC would know the learner (e.g. interviews). Sales cold-call NPCs: warm in-world intro **without** learner name.

Implementation: `packages/core/src/package/interpolatePackage.ts`.

## Opening quality

Do not meta-narrate “this is practice.” Domain-specific first beats:

- **Interviews:** opening = who I am + thanks only (greet with `{{learnerFirstName}}` when natural). On the next NPC turn, deliver the **substantive interview stem once** if the learner has not started a real story yet (rich brief is expected — e.g. who/problem/what you'd cut). Do **not** put that stem in the opening / same breath as the greeting. After the story starts, deepen one angle at a time. `learnerCue`: greet back; when asked, tell one clear story.
- **Sales:** opening = buyer intro + situation + challenge (warm in-world; slightly less abrupt). Learner opens/agendas after that. No magical learner-name use on cold calls.

## Hard rules

- Fixture must stand alone; play-time uses package fields only.
- `instructions` = NPC system behavior; `scenario.context` / `goals` / `constraints` = learner-facing; `hiddenFacts` withheld until earned.
- Criterion ↔ checkpoint IDs must stay consistent.
- Content-only: no LiveKit/config/player methodology branches.
- Only allowlisted `{{tokens}}` in fixtures and `packages.es.ts`.

## Verify

1. `pnpm check:templates`
2. `pnpm test`
3. `pnpm build`
4. Tell the user to check the live app: `pnpm --filter @breatheco-de/roleplay-embed dev` — new fixture appears in the localhost picker.

# Adding methodologies and fixtures

Authoring guide for new methodology templates and playable package fixtures. Coding agents should load the project skill [`.agents/skills/roleplay-add-methodology-or-fixture/SKILL.md`](../.agents/skills/roleplay-add-methodology-or-fixture/SKILL.md) (plus [reference.md](../.agents/skills/roleplay-add-methodology-or-fixture/reference.md)).

## Where content lives

| Kind | Path | Role |
|------|------|------|
| Methodology template | `packages/methodologies/<slug>/vN.json` | Authoring preset (rubric, checkpoints, prompt hints) |
| Fixture (RoleplayPackage) | `packages/fixtures/<id>.json` | Play-time source of truth — fully inlined |
| Localhost picker | `apps/embed/lib/devPackages.ts` | Manual registration for embed menu |

The player never branches on methodology slug. Runtime uses only the package.

## Policies

- Fixtures are frozen copies; updating a template does not auto-update fixtures.
- Breaking rubric/checkpoint meaning → add `v2.json` (do not silently rewrite `v1`).
- Keep manual `devPackages.ts` registration (no auto-scan).
- Add a LearnPack example under `examples/` only when shipping that course (see [learnpack-assessment-component.md](learnpack-assessment-component.md)).

## Quality bar

Use SPIN as the completeness reference:

- `packages/methodologies/spin/v1.json`
- `packages/fixtures/spin-discovery.json`

## Verify

```bash
pnpm test
pnpm build
pnpm --filter @breatheco-de/roleplay-embed dev
```

Confirm the new fixture appears in the localhost package picker.

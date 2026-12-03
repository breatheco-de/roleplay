# LearnPack assessment component: `roleplay`

Roleplay joins LearnPack as an **assessment** component (same family as quizzes / ordering): authored as a markdown fence in the exercise README; the IDE mounts `@breatheco-de/roleplay-player`.

## components_v2-ready fields

| Field | Required | Description |
|-------|----------|-------------|
| `id` | yes | Unique in the step |
| `package` | yes | Relative path to a RoleplayPackage JSON file in the exercise |
| `heading` | no | Optional title |
| `format` | no | `chat` \| `voice`; omit → player chooser |
| `mode` | no | `practice` \| `assessment` |

Proposed catalog entry:

- `name: roleplay`
- `category: assessment`
- `decidedBy: syllabus`

## Fence example

````markdown
### Practice: SPIN discovery call

```roleplay id="spin-discovery-1" format="chat" mode="practice" package="./roleplay/spin-discovery.json"
```
````

## On-disk exercise shape

See `examples/learnpack-spin-discovery/`.

## IDE mount contract

```tsx
<RoleplayPlayer
  config={learnpackDefaults} // apiBaseUrl, voice provider, storage
  package={packageFromExerciseFile}
  format={fence.format}
  mode={fence.mode}
  token={attemptToken} // short-lived; required for assessment
  userId={learnpackUserId}
  onComplete={(e) => markAssessmentComplete(fence.id, e.result)}
  onError={(e) => reportMisconfig(fence.id, e)}
/>
```

### Identity and telemetry

- LearnPack already knows the learner; prefer **props** (`userId`, `token`) plus **`onComplete` / lifecycle callbacks** for gradebook telemetry.
- `token` is an **attempt-scoped** credential for Vercel brain APIs (`Authorization: Bearer`), also accepted as iframe `?token=`.
- Do not put long-lived LearnPack session secrets in the iframe URL.

## Grading

- Checkpoint `rubric:partial` events remain telemetry-only (stub); the learner scorecard is **final-only**.
- Final grade (`POST /api/score`, NDJSON): **Jev** via OpenRouter Decisions API scores each rubric criterion (drip via `rubric:criterion`), then OpenRouter chat writes coach prose (quotes, summary, strengths, try-next). Requires only `OPENROUTER_API_KEY` (optional `OPENROUTER_JEV_MODEL`, default `~typesafe/jev-latest`).
- Strict validation: every criterion present and in-scale, or grading fails → Retry grading (same attempt / transcript). Never show stub mid-scores as a successful result.
- `onComplete` / `roleplay:complete` fire only on successful `rubric:final` — not on call end or failed grading.
- Post-score **debrief coach** (`POST /api/debrief`): explains this attempt only; refuses re-grades and NPC replay.

## UI / call settings (embed)

Full-bleed dark player; voice = center volume-reactive orb; Meet-style Mute / Settings / End; captions on by default; ephemeral user line.

## Edge cases (locked)

1. Practice resumes from localStorage; assessment never resumes after refresh.
2. Format unset → chooser (no silent chat default).
3. Voice failure → diagnose codes + fix steps + Retry / Continue in chat.
4. Missing/invalid package → fail closed.
5. Methodology re-apply → confirm before overwrite (authoring).
6. Progressive scoring + retry final only.
7. Single active tab (Take over / Start new).
8. Mic disconnect → Settings to pick another device.

## Follow-up in LearnPack IDE / CLI

1. Add `roleplay` to `components_v2.yml` (+ v1 assessment list).
2. Parse ` ```roleplay ` fences.
3. Mount `RoleplayPlayer` with package file load.
4. Wire `onComplete` into step progress.

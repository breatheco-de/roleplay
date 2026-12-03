# Engineering Overview

**Roleplay** is a production-grade, embeddable **practice-and-assessment engine** for conversational skills. Learners rehearse realistic scenarios against an AI counterpart—then receive **criterion-level, evidence-backed** feedback from the transcript. The same content artifact powers formative rehearsal and summative attempts without forking the scenario tree.

This document is written for **engineering recruiters and senior engineers**: system design, patterns, and how learning-science constraints are encoded in runtime behavior. Product positioning lives in [product.md](product.md).

---

## Highlights at a glance

| Signal | What’s in the repo |
|--------|--------------------|
| **Hexagonal domain** | `@breatheco-de/roleplay-core` — pure TypeScript, **no React, no I/O** |
| **Dual-mode engine** | Practice vs Assessment as **platform policy overlays**, one `RoleplayPackage` |
| **Schema-driven content** | Zod-validated Config · MethodologyTemplate · RoleplayPackage |
| **Explicit FSM** | Session lifecycle with illegal transitions rejected + typed **EventBus** |
| **Fail-closed grading** | Incomplete rubrics never become a successful grade |
| **Host-agnostic delivery** | LearnPack markdown fence **or** iframe `postMessage` protocol v1 |
| **Monorepo craft** | pnpm workspaces · Turborepo · Vitest · Next.js brain on Vercel |
| **Shipped methodologies** | SPIN · MEDDIC · STAR · LOPRP (+ fixtures as runtime packages) |
| **Voice without WebRTC rooms** | Browser media + HTTP STT/TTS (Deepgram / ElevenLabs behind ports) |
| **i18n** | `en` / `es` UI and speech locale |

---

## 1. Product intent (encoded in runtime)

| Mode | Pedagogical role | Runtime behavior |
|------|------------------|------------------|
| **Practice** | Formative rehearsal | Coaching-friendly NPC policy, resumable drafts, optional hints, retakes |
| **Assessment** | Summative attempt | Strict NPC policy, no resume after refresh, token-gated attempts, turn/time caps |

Instructional designers **author once**. Mode-specific policy is a platform overlay—not a scenario fork—so formative vs summative constraints stay consistent as content scales.

**Engineering success criteria:**

1. **Transferable skill practice** — methodologies (SPIN, MEDDIC, STAR, …) live in data; the runtime never `switch`es on framework slug.
2. **Credible assessment** — rubric-complete, evidence-backed grades; **fail closed** when scoring is incomplete.
3. **Host-agnostic delivery** — native React mount (LearnPack) or iframe embed with a typed event protocol for LMS gradebooks.

---

## 2. System architecture at a glance

```
┌─────────────────────────────────────────────────────────────────┐
│  Host (LearnPack IDE / LMS / top-level embed)                   │
│  · markdown ```roleplay fence  · props / postMessage            │
└────────────────────────────┬────────────────────────────────────┘
                             │ RoleplayPlayer (React)
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  @breatheco-de/roleplay-player                                  │
│  ChatScene · VoiceCallScene · Results · Debrief · HostAdapter   │
└────────────────────────────┬────────────────────────────────────┘
                             │ SessionController + EventBus
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  @breatheco-de/roleplay-core  (pure domain)                     │
│  Zod schemas · FSM · ports · prompts · rubric merge             │
└────────────────────────────┬────────────────────────────────────┘
                             │ HTTP (streaming) / STT / TTS
                             ▼
┌─────────────────────────────────────────────────────────────────┐
│  apps/embed  (Next.js on Vercel — “brain”)                      │
│  /api/turn  /api/score  /api/debrief  /api/stt  /api/tts        │
└─────────────────────────────────────────────────────────────────┘
```

### Monorepo topology

| Package / app | Responsibility |
|---------------|----------------|
| `@breatheco-de/roleplay-core` | Domain model, validation, session FSM, prompt builders, scoring ports — **no React, no I/O** |
| `@breatheco-de/roleplay-player` | Presentation layer, browser voice adapter, auth/session glue, host adapters |
| `apps/embed` | Deployable brain: turn generation, rubric scoring, speech proxies |
| `packages/methodologies` | Versioned **MethodologyTemplate** presets (authoring) |
| `packages/fixtures` | Self-contained **RoleplayPackage** JSON (runtime source of truth) |
| `examples/*` | LearnPack course samples with fence + on-disk package |

**Tooling:** pnpm workspaces · Turborepo task graph · TypeScript throughout · Vitest for core unit tests · Zod for runtime contracts.

---

## 3. Architectural principles

### 3.1 Ports and adapters (hexagonal core)

The domain depends on **interfaces**, not vendors:

- **ConversationPort** — learner turns in, NPC tokens out (HTTP streaming or mock).
- **VoicePort** — mic/speakers lifecycle (browser MediaDevices or noop).
- **SpeechToTextPort / TextToSpeechPort** — STT/TTS behind config (`deepgram` | `elevenlabs`).
- **ScoreFinalFn** — progressive final grading injected into the session controller.

Swapping speech vendors or transport is a **configuration change**, not a rewrite of session logic. Tests use mock/fake adapters without network—classic dependency inversion applied to productized AI.

### 3.2 Schema-driven content (“content as data”)

Three first-class artifacts, each Zod-validated:

1. **RoleplayConfig** (`defineConfig`) — API base URL, voice providers, storage, UI flags, auth policy.
2. **MethodologyTemplate** — authoring presets: rubric, checkpoints, prompt hints, scenario scaffolds. Versioned (`v1.json`, `v2.json` on breaking meaning).
3. **RoleplayPackage** — play-time source of truth: scenario, NPC persona + hidden facts, checkpoints, rubric, opening beat, mode overrides.

**Invariant:** the player never branches on methodology slug. Runtime consumes only the inlined package. Templates are apply-and-copy into fixtures; updating a template does **not** silently mutate shipped packages (immutability for instructional integrity).

### 3.3 Explicit session state machine

```
boot → ready → format_prompt | voice_devices → briefing → in_session → debrief → scored → ended
```

Illegal transitions are rejected. That yields predictable UX under edge cases (missing format, voice fallback to chat, abort, auto-end on time/turns) and a clean telemetry surface via a typed **EventBus**—session control as a first-class protocol, not scattered UI flags.

### 3.4 Fail closed

Invalid packages, incomplete rubric scores, and missing assessment tokens fail loudly. Mid-call checkpoint stubs are **telemetry-only**; learners never see stub mid-scores as a successful grade. `onComplete` / `roleplay:complete` fire only after a successful `rubric:final`.

---

## 4. How practice and assessment are achieved

### 4.1 Dual-mode policy overlays

Platform-owned mode policies append to NPC system prompts and **win on conflict** with package instructions:

- **Practice** — conversational rope, recovery space for thin answers, still in character (no labeled checklists spoken aloud).
- **Assessment** — short clarifiers only, no coaching or framework tutoring, brief wrap-up when answers stay vague.

Packages may supply `modeOverrides` for persona/instructions per mode without duplicating the whole scenario—**policy as product**, not prompt spaghetti.

### 4.2 Checkpoints as formative scaffolding

Checkpoints group rubric criteria into pedagogical beats (e.g. “Discovery” → situation/problem/implication). Completing a checkpoint emits `rubric:partial` for host telemetry and can surface hints in practice—scaffolded rehearsal without contaminating the summative scorecard.

### 4.3 Rubric-first scoring pipeline

Final scoring is a **two-pass AI pipeline** on the server:

1. **Criterion scoring (Jev / OpenRouter Decisions API)** — each rubric criterion → structured decision; scores drip as `rubric:criterion` for progressive UI.
2. **Coach prose (chat completion)** — locked numeric scores stay fixed while a second pass writes summary, strengths, evidence quotes, and try-next guidance.

Completeness is asserted (`assertCompleteFinalScores`): every criterion present and in-scale, or grading fails and the learner can **Retry grading** on the same transcript (no forced replay). That separates **performance capture** from **grading reliability**.

Post-score **debrief coach** (`POST /api/debrief`) explains the attempt only; it refuses re-grades and NPC replay—preserving assessment integrity after the gate closes.

### 4.4 Attempt discipline

| Concern | Practice | Assessment |
|---------|----------|------------|
| Resume after refresh | localStorage restore | Never restore |
| Auth | May be anonymous / login-skipped on localhost | Token required when `requireTokenForAssessment` |
| Caps | Soft / package-driven | Turn defaults (e.g. 12 learner turns) + optional time limit |
| Completion signal | Optional host wiring | Gradebook via `onComplete` / `postMessage` |

Single-active-tab guard (take over / start new) prevents split-brain attempts.

---

## 5. Conversation and voice stack

### 5.1 Turn brain

`POST /api/turn` streams NPC responses. Prompt construction lives in core (`buildTurnMessages`): package instructions, mode overlay, scenario context, hidden facts, transcript—keeping authoring and runtime prompts **versionable and testable**.

### 5.2 Voice UX without a WebRTC room

Voice is **browser-local media** + HTTP speech APIs:

- Center volume-reactive orb; Meet-style Mute · Settings · End.
- Captions by default; ephemeral “You:” line for turn confirmation.
- Diagnosable error codes (`MIC_DENIED`, `INSECURE_CONTEXT`, `VOICE_NETWORK_BLOCKED`, …) with fix steps and **Retry voice / Continue in chat**.

Media transport (`voice.provider: browser | none`) is deliberately decoupled from STT/TTS vendors so speech quality and call UX evolve independently.

### 5.3 Chat parity

Chat and voice share the same session controller and scoring path. Format is host-declared or explicitly chosen—**never silently defaulted**—so modality remains a conscious UX decision.

---

## 6. Host integration model

### LearnPack assessment component

Authored as a markdown fence in the exercise README:

````markdown
```roleplay id="spin-discovery-1" format="chat" mode="practice" package="./roleplay/spin-discovery.json"
```
````

The IDE mounts `RoleplayPlayer` with the package file, attempt token, and lifecycle callbacks. Category: **assessment** (same family as quizzes), decided by syllabus.

### Dual host adapters

- **Callback adapter** — native embeds (`onComplete`, `onError`, …).
- **postMessage adapter** — iframe protocol (`roleplay:ready`, `roleplay:complete`, …) with `protocolVersion: 1`.

Hosts receive structured events for progress and gradebook sync without coupling to internal UI state.

### Identity

Top-level embed integrates BreatheCode login and shared cookie semantics for `.4geeks.com`. Hosted iframes pass attempt-scoped Bearer tokens without writing long-lived session secrets into the URL. Profile lookup gates mount when login is required.

---

## 7. Educational design encoded in engineering

| Learning-science idea | Implementation |
|-----------------------|----------------|
| **Deliberate practice** | Realistic NPC + hidden facts; goals/constraints; time pressure |
| **Formative feedback** | Hints, practice policy, progressive criterion drip, debrief coach |
| **Criterion-referenced assessment** | Weighted rubrics, level descriptors, pass rules (`minOverall`) |
| **Constructive alignment** | Checkpoints and criteria from the same methodology template |
| **Authentic performance** | Chat or voice performance tasks, not multiple-choice proxies |
| **Integrity** | Assessment non-resume, no mid-score as final, debrief cannot re-grade |

SPIN Selling ships as the completeness reference (methodology + fixture), establishing a quality bar for new frameworks.

---

## 8. Reliability, security, and operability

- **Contract validation** at the boundary (Zod) for config, packages, fences, and rubric results.
- **Secrets** stay server-side (`OPENROUTER_API_KEY`, `DEEPGRAM_API_KEY`, `ELEVENLABS_API_KEY`); the browser talks only to the embed API.
- **Streaming** (token deltas, NDJSON score progress) for perceived latency—brain on Vercel Node/Fluid Compute.
- **i18n** — `en` / `es` for UI and speech locale, with optional host lock.
- **Agent skills** in-repo (`.agents/skills/`) document how to add methodologies/fixtures so content scale does not erode invariants.

---

## 9. What this stack signals

From an engineering-hiring lens, Roleplay demonstrates:

1. **Domain-driven boundaries** — a testable core separated from React and cloud I/O.
2. **Productized AI** — prompts, scoring, and mode policy as versioned product logic, not one-off chat wrappers.
3. **Assessment literacy** — formative vs summative behaviors encoded in persistence, auth, NPC policy, and completion contracts.
4. **Integration pragmatism** — fences, iframe protocol, and native mount for LMS/LearnPack distribution.
5. **Operational clarity** — diagnosable voice failures, fail-closed grading, progressive score UX without lying about stub scores.

---

## 10. Further reading

| Doc | Audience |
|-----|----------|
| [product.md](product.md) | PM product context, personas, JTBD |
| [../README.md](../README.md) | Quick start, packages, voice/auth notes |
| [../docs/learnpack-assessment-component.md](../docs/learnpack-assessment-component.md) | Fence contract, grading, locked edge cases |
| [../docs/adding-methodologies-and-fixtures.md](../docs/adding-methodologies-and-fixtures.md) | Content authoring workflow |
| `../.agents/skills/roleplay-add-methodology-or-fixture/` | Agent playbook for shipping new frameworks |

---

*Stack snapshot: TypeScript · pnpm · Turborepo · React · Next.js · Zod · Vitest · Vercel · OpenRouter (Jev + chat) · Deepgram / ElevenLabs.*

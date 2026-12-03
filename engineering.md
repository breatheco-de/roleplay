# Engineering Overview

**Roleplay** is an embeddable practice-and-assessment engine for conversational skills. Learners rehearse realistic scenarios (sales discovery, behavioral interviews, and similar frameworks) against an AI counterpart, then receive criterion-level feedback grounded in evidence from the transcript.

This document describes the technical architecture and how design choices map to educational outcomes. It is written for engineering recruiters and technical hiring partners evaluating system design, product craft, and learning-science alignment.

---

## 1. Product intent

| Mode | Pedagogical role | Runtime behavior |
|------|------------------|------------------|
| **Practice** | Formative rehearsal | Coaching-friendly NPC policy, resumable drafts, optional hints, retakes |
| **Assessment** | Summative attempt | Strict NPC policy, no resume after refresh, token-gated attempts, turn/time caps |

The same content artifact (a **RoleplayPackage**) drives both modes. Mode-specific policy is applied as a platform overlay rather than forking scenarios—so instructional designers author once, and the engine enforces formative vs. summative constraints consistently.

**Success criteria for the product:**

1. **Transferable skill practice** — scenarios encode methodology (SPIN, MEDDIC, STAR, …) without the runtime hard-coding framework names into control flow.
2. **Credible assessment** — grades are rubric-complete, evidence-backed, and fail closed when scoring is incomplete.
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

Tooling: **pnpm workspaces**, **Turborepo** task graph, **TypeScript** throughout, **Vitest** for core unit tests, **Zod** for runtime contracts.

---

## 3. Architectural principles

### 3.1 Ports and adapters (hexagonal core)

The domain depends on interfaces, not vendors:

- **ConversationPort** — learner turns in, NPC tokens out (HTTP streaming or mock).
- **VoicePort** — mic/speakers lifecycle (browser MediaDevices or noop).
- **SpeechToTextPort / TextToSpeechPort** — STT/TTS providers behind config (`deepgram` | `elevenlabs`).
- **ScoreFinalFn** — progressive final grading injected into the session controller.

Swapping speech vendors or transport is a configuration change, not a rewrite of session logic. Tests use mock/fake adapters without network.

### 3.2 Schema-driven content (“content as data”)

Three first-class artifacts, each Zod-validated:

1. **RoleplayConfig** (`defineConfig`) — how the player runs: API base URL, voice providers, storage, UI flags, auth policy.
2. **MethodologyTemplate** — authoring presets: rubric, checkpoints, prompt hints, scenario scaffolds. Versioned (`v1.json`, `v2.json` on breaking meaning).
3. **RoleplayPackage** — play-time source of truth: scenario, NPC persona + hidden facts, checkpoints, rubric, opening beat, mode overrides.

**Invariant:** the player never `switch`es on methodology slug. Runtime consumes only the inlined package. Templates are apply-and-copy into fixtures; updating a template does not silently mutate shipped packages (immutability for instructional integrity).

### 3.3 Explicit session state machine

Session lifecycle is a finite-state machine (not ad-hoc UI flags):

`boot → ready → format_prompt | voice_devices → briefing → in_session → debrief → scored → ended`

Illegal transitions are rejected. That yields predictable UX under edge cases (missing format, voice fallback to chat, abort, auto-end on time/turns) and a clean telemetry surface via a typed **EventBus**.

### 3.4 Fail closed

Invalid packages, incomplete rubric scores, and missing assessment tokens fail loudly. Mid-call checkpoint stubs are telemetry-only; learners never see stub mid-scores as a successful grade. `onComplete` / `roleplay:complete` fire only after a successful `rubric:final`.

---

## 4. How practice and assessment are achieved

### 4.1 Dual-mode policy overlays

Platform-owned mode policies are appended to NPC system prompts and **win on conflict** with package instructions:

- **Practice** — more conversational rope, recovery space for thin answers, still in character (no labeled checklists spoken aloud).
- **Assessment** — short clarifiers only, no coaching or framework tutoring, brief wrap-up when answers stay vague.

Packages may supply `modeOverrides` for persona/instructions per mode without duplicating the whole scenario.

### 4.2 Checkpoints as formative scaffolding

Checkpoints group rubric criteria into pedagogical beats (e.g. “Discovery” → situation/problem/implication). Completing a checkpoint emits `rubric:partial` for host telemetry and can surface hints in practice—supporting **scaffolded rehearsal** without contaminating the summative scorecard.

### 4.3 Rubric-first scoring pipeline

Final scoring is a two-pass AI pipeline on the server:

1. **Criterion scoring (Jev / OpenRouter Decisions API)** — each rubric criterion mapped to a structured decision; scores drip to the client as `rubric:criterion` for progressive UI.
2. **Coach prose (chat completion)** — locked numeric scores are held fixed while a second pass writes summary, strengths, evidence quotes, and try-next guidance.

Completeness is asserted (`assertCompleteFinalScores`): every criterion present and in-scale, or grading fails and the learner can **Retry grading** on the same transcript (no forced replay of the call). That separates **performance capture** from **grading reliability**—important for fair assessment UX.

Post-score **debrief coach** (`POST /api/debrief`) explains the attempt only; it refuses re-grades and NPC replay, preserving assessment integrity.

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

`POST /api/turn` streams NPC responses. Prompt construction lives in core (`buildTurnMessages`): package instructions, mode overlay, scenario context, hidden facts for the model, and transcript—keeping authoring and runtime prompts versionable and testable.

### 5.2 Voice UX without a WebRTC room

Voice is **browser-local media** + HTTP speech APIs:

- Center volume-reactive orb, Meet-style Mute · Settings · End.
- Captions by default; ephemeral “You:” line for turn confirmation.
- Diagnosable error codes (`MIC_DENIED`, `INSECURE_CONTEXT`, `VOICE_NETWORK_BLOCKED`, …) with fix steps and **Retry voice / Continue in chat**.

Media transport (`voice.provider: browser | none`) is deliberately decoupled from STT/TTS vendors so speech quality and call UX can evolve independently.

### 5.3 Chat parity

Chat and voice share the same session controller and scoring path. Format is either declared by the host or chosen explicitly—never silently defaulted—so modality choice remains a conscious UX decision.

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
| **Constructive alignment** | Checkpoints and criteria authored from the same methodology template |
| **Authentic performance** | Chat or voice performance tasks, not multiple-choice proxies |
| **Integrity** | Assessment non-resume, no mid-score as final, debrief cannot re-grade |

SPIN Selling ships as the completeness reference (methodology + fixture), establishing a quality bar for new frameworks.

---

## 8. Reliability, security, and operability

- **Contract validation** at the boundary (Zod) for config, packages, fences, and rubric results.
- **Secrets** stay server-side (`OPENROUTER_API_KEY`, `DEEPGRAM_API_KEY`, `ELEVENLABS_API_KEY`); the browser talks only to the embed API.
- **Streaming** (token deltas, NDJSON score progress) for perceived latency without Edge-only assumptions—brain runs on Vercel Node/Fluid Compute.
- **i18n** — `en` / `es` for UI and speech locale, with optional host lock.
- **Agent skills** in-repo (`.agents/skills/`) document how to add methodologies/fixtures so content scale does not erode invariants.

---

## 9. What this stack signals

From an engineering-hiring lens, Roleplay demonstrates:

1. **Domain-driven boundaries** — a testable core separated from React and cloud I/O.
2. **Productized AI** — prompts, scoring, and mode policy treated as versioned product logic, not one-off chat wrappers.
3. **Assessment literacy** — formative vs. summative behaviors encoded in persistence, auth, NPC policy, and completion contracts.
4. **Integration pragmatism** — fences, iframe protocol, and native mount for LMS/LearnPack distribution.
5. **Operational clarity** — diagnosable voice failures, fail-closed grading, progressive score UX without lying about stub scores.

---

## 10. Further reading

| Doc | Audience |
|-----|----------|
| [README.md](README.md) | Quick start, packages, voice/auth notes |
| [docs/learnpack-assessment-component.md](docs/learnpack-assessment-component.md) | Fence contract, grading, locked edge cases |
| [docs/adding-methodologies-and-fixtures.md](docs/adding-methodologies-and-fixtures.md) | Content authoring workflow |
| `.agents/skills/roleplay-add-methodology-or-fixture/` | Agent playbook for shipping new frameworks |

---

*Stack snapshot: TypeScript · pnpm · Turborepo · React · Next.js · Zod · Vitest · Vercel · OpenRouter (Jev + chat) · Deepgram / ElevenLabs.*

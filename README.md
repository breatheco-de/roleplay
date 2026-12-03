# Roleplay player

Embeddable roleplay player for LearnPack and LMS hosts: full-bleed chat or voice practice with methodology-backed packages, progressive rubric scoring, and a Vercel-hosted brain.

## Packages

| Package | Role |
|---------|------|
| `@breatheco-de/roleplay-core` | Config, RoleplayPackage / methodology / fence schemas, FSM, events, ports |
| `@breatheco-de/roleplay-player` | React player (LearnPack native + iframe) |
| `apps/embed` | Next.js on Vercel — iframe page + `/api/*` |
| `packages/methodologies` | Versioned templates (SPIN, MEDDIC, STAR stubs) |
| `packages/fixtures` | Self-contained packages (e.g. SPIN discovery) |
| `examples/learnpack-spin-discovery` | Sample LearnPack course with ` ```roleplay ` fence |

## Three artifacts

1. **RoleplayConfig** (`defineConfig`) — how the player runs (API, voice provider, storage, UI).
2. **MethodologyTemplate** — authoring presets; apply/copy into a package (confirm before overwrite).
3. **RoleplayPackage** — play-time source of truth (scenario, NPC, rubric, checkpoints). The player never `switch`es on methodology.

Human guide: [docs/adding-methodologies-and-fixtures.md](docs/adding-methodologies-and-fixtures.md). Agent playbook: [Agent skills](#agent-skills).

## Agent skills

Repo skills live under [`.agents/skills/`](.agents/skills/). For new content, start here:

| Skill | Use when |
|-------|----------|
| [`roleplay-add-methodology-or-fixture`](.agents/skills/roleplay-add-methodology-or-fixture/SKILL.md) | Adding or updating MethodologyTemplates (`packages/methodologies`) and RoleplayPackage fixtures (`packages/fixtures`), including rubric/checkpoints and localhost picker registration |

## Quick start

```bash
pnpm install
pnpm build
pnpm test
```

Run the embed app locally:

```bash
pnpm --filter @breatheco-de/roleplay-embed dev
```

Open `http://localhost:3010?format=chat` (or omit `format` to get the chooser).

Check the live app with that command — the agent does not keep a dev server running for you.

### Vercel

Deploy `apps/embed` (see root `vercel.json`). Set `DEEPGRAM_API_KEY` / `ELEVENLABS_API_KEY` (and optional `ELEVENLABS_VOICE_ID`) for voice STT/TTS; chat works without them.

## LearnPack

Native mount:

```tsx
import { RoleplayPlayer } from "@breatheco-de/roleplay-player";
import "@breatheco-de/roleplay-player/styles.css";

<RoleplayPlayer
  config={{ apiBaseUrl: "https://your-deploy.vercel.app" }}
  package={spinDiscoveryPackage}
  format="chat"
  mode="practice"
  token={attemptToken}
  onComplete={(e) => console.log(e.result)}
/>
```

Fence contract and IDE notes: [docs/learnpack-assessment-component.md](docs/learnpack-assessment-component.md).

### Identity / token

- **Top-level** `roleplay.4geeks.com`: if there is no BreatheCode session, the embed redirects to hosted login (`/v1/auth/view/login?url=<callback>`), using the current path + querystring as `url` so deep links (e.g. `?package=spin&mode=practice`) return after sign-in. After callback, only **`login`** tokens are written to the shared `4g_tok` cookie (`Domain=.4geeks.com`). Profile (`GET /v1/auth/user/me`) must succeed before the player mounts (Retry if it fails).
- **Host / iframe**: pass `token` and ideally `userId` (props or `?token=` / `?userId=`). Attempt-scoped tokens work for that visit but do **not** overwrite `4g_tok`.
- **Localhost**: login may be skipped for package picker / anonymous testing (`auth.requireLogin: false`).
- LearnPack telemetry/grades: use `onComplete` / `postMessage` (`roleplay:complete`); host already knows the learner.
- Assessment still requires a token when `auth.requireTokenForAssessment` is true.

## Voice UX

- Center volume-reactive orb; agent captions; ephemeral “You:” line.
- Meet-style **Mute · Settings · End**; Settings sheet for mic/speaker (camera reserved, `allowCamera: false`).
- Browser mic/speakers behind `VoicePort` (`packages/player/src/voice/browser/`). Speech uses `/api/stt` + `/api/tts` (Deepgram / ElevenLabs via config). Brain stays on Vercel `/api/turn`.

### Voice debug codes

`MIC_DENIED`, `MIC_NOT_FOUND`, `MIC_DISCONNECTED`, `INSECURE_CONTEXT`, `VOICE_SESSION_FAILED`, `VOICE_CONNECT_TIMEOUT`, `VOICE_NETWORK_BLOCKED`, `VOICE_UNSUPPORTED` — each shows fix steps plus Retry voice / Continue in chat.

### Swapping speech vendors

1. Set `voice.stt.provider` / `voice.tts.provider` to `deepgram` or `elevenlabs` in `defineConfig`.
2. Ensure the matching API keys are set on the embed server.
3. Media transport is `voice.provider: "browser" | "none"` (no WebRTC room).

## Progressive scoring

Checkpoint completion → `rubric:partial`. End → final merge → `rubric:final`. On final failure, **Retry grading** without replaying the call.

## Scripts

- `pnpm build` — core, player, embed
- `pnpm test` — core Vitest
- `pnpm lint` — ESLint

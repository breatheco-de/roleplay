# Real-time notifications with Soketi (Pusher-compatible)

> Temporary doc — safe to delete when no longer needed.

## Overview

4Geeks uses **Soketi**, an open-source Pusher-compatible WebSocket server, for real-time client notifications. The frontend talks to Soketi with the official **`pusher-js`** client (not Socket.IO).

Today this channel is used mainly for **live survey delivery** (including course-completion surveys).

## Architecture

```
Backend (Breathecode)
        │  publishes Pusher-protocol event
        ▼
   Soketi server
   (default host: stream.4geeks.ai:443)
        │  WebSocket (ws/wss)
        ▼
   Frontend (pusher-js via usePusher)
        │  channel: public-user-{userId}
        │  event:   survey
        ▼
   SurveyListener → SurveyModal
        │  REST follow-up
        ▼
   Breathecode /v1/feedback/...
```

## Key files

| File | Role |
|------|------|
| `src/hooks/usePusher.js` | Creates the Pusher/Soketi client, subscribes to the user channel, binds the `survey` event |
| `src/components/Survey/SurveyListener.jsx` | App-level listener; opens the survey modal when an event arrives |
| `src/components/Survey/SurveyModal.jsx` | UI + survey open/partial/submit against breathecode |
| `src/pages/_app.jsx` | Mounts `<SurveyListener userId={user?.id} />` for all pages |
| `next.config.js` | Exposes `NEXT_PUBLIC_SOKETI_KEY`, `NEXT_PUBLIC_SOKETI_HOST`, `NEXT_PUBLIC_SOKETI_PORT` |
| `src/services/breathecode.js` | Feedback REST helpers used after the realtime event |

## Configuration

Env vars (public, required in the browser):

| Variable | Purpose | Fallback in code |
|----------|---------|------------------|
| `NEXT_PUBLIC_SOKETI_KEY` | Soketi app key | none (required; connection skipped if missing) |
| `NEXT_PUBLIC_SOKETI_HOST` | Soketi hostname | `stream.4geeks.ai` |
| `NEXT_PUBLIC_SOKETI_PORT` | Soketi port | `443` |

Client options in `usePusher`:

- `forceTLS: true`, `encrypted: true`
- `disableStats: true`
- `enabledTransports: ['ws', 'wss']`

If `SOKETI_KEY`, `HOST`, or `PORT` is missing, the hook logs a warning and **does not** connect (surveys over realtime will not work).

## Connection lifecycle

1. User authenticates; `useAuth` exposes `user.id`.
2. `_app.jsx` renders `SurveyListener` with that id.
3. `usePusher` runs only when `isWindow` is true and `userId` is set.
4. A `Pusher` instance connects to Soketi.
5. The client subscribes to `public-user-{userId}`.
6. On unmount / `userId` change, it unbinds `survey`, unsubscribes, and disconnects.

## Channel and events

- **Channel:** `public-user-{userId}` (public channel; no private auth endpoint in the frontend)
- **Event:** `survey`

Payload handling in `usePusher`:

- Always calls `onSurveyReceived(data)` when present.
- If `data.trigger_context.trigger_type === 'course_completed'`, also calls `onCourseCompleted(data)` when provided.
- `SurveyListener` currently only passes `onSurveyReceived` (opens the modal).

## After the realtime event (REST)

Realtime only **delivers** the survey. Interaction uses breathecode feedback APIs:

- `markSurveyOpened(surveyResponseId)`
- `saveSurveyPartial(surveyResponseId, answers)`
- `submitSurveyAnswer(responseId, answers)`
- Related: `getPendingSurveyResponses`, `getSurveyResponse`, etc.

## Dependency note

- Runtime library: `pusher-js` (see `package.json`)
- `socket.io-client` is also listed in dependencies but is **not** used by this Soketi/survey flow

## Debugging

`usePusher` and `SurveyListener` log with `[Pusher]` / `[SurveyListener]` prefixes for:

- init skips (no window / no userId / missing config)
- connected / disconnected / connection error
- subscription success / error
- incoming `survey` payloads and course-completion detection

## Extending realtime notifications

To add another realtime event type:

1. Have the backend publish to the same (or another) Pusher channel/event on Soketi.
2. In `usePusher`, `userChannel.bind('<event-name>', handler)`.
3. Wire a callback into a listener component (same pattern as `SurveyListener`), or generalize the hook to support multiple event handlers.

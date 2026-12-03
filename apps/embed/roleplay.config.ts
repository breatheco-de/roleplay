import { defineConfig } from "@breatheco-de/roleplay-core";

export default defineConfig({
  protocolVersion: 1,
  apiBaseUrl: "",
  storage: "local",
  conversation: { transport: "httpStreaming" },
  voice: {
    provider: "browser",
    stt: { provider: "deepgram", path: "/api/stt" },
    tts: { provider: "deepgram", path: "/api/tts" },
  },
  ui: {
    theme: "dark",
    showFormatChooser: true,
    captionsDefault: true,
    showEphemeralUserLine: true,
    transcriptSheet: true,
    showHints: true,
    showInCallSettings: true,
    allowCamera: false,
    showExerciseReminder: true,
  },
  // Mode defaults to practice; omit `mode` / `modeLocked` so learners can switch
  // unless the host pins them (e.g. embed `?mode=assessment` without modeUnlocked=1).
  session: { persistKeyPrefix: "roleplay:session" },
  host: { postMessage: { targetOrigin: "*" } },
  events: { emitTokensToHost: false },
  auth: { requireTokenForAssessment: true },
});

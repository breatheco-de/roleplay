import { z } from "zod";

export const RoleplayConfigSchema = z.object({
  protocolVersion: z.literal(1).default(1),
  apiBaseUrl: z.string().default(""),
  format: z.enum(["chat", "voice"]).optional(),
  /** Learner presentation language (UI + NPC/coach speech). */
  locale: z.enum(["en", "es"]).default("en"),
  /**
   * When true, learners cannot change language in Settings.
   * Set by hosts that pin locale in config or via `?locale=` / `?lang=`.
   */
  localeLocked: z.boolean().default(false),
  storage: z.enum(["local", "memory"]).default("local"),
  conversation: z
    .object({
      transport: z.enum(["httpStreaming", "mock"]).default("httpStreaming"),
    })
    .default({}),
  voice: z
    .object({
      /** Local mic/speakers (`browser`) or disabled (`none`). */
      provider: z.enum(["browser", "none"]).default("browser"),
      stt: z
        .object({
          provider: z.enum(["deepgram", "elevenlabs"]).default("deepgram"),
          path: z.string().default("/api/stt"),
        })
        .default({}),
      tts: z
        .object({
          provider: z.enum(["deepgram", "elevenlabs"]).default("elevenlabs"),
          path: z.string().default("/api/tts"),
          voiceId: z.string().optional(),
        })
        .default({}),
    })
    .default({}),
  ui: z
    .object({
      theme: z.enum(["dark", "light"]).default("dark"),
      showFormatChooser: z.boolean().default(true),
      captionsDefault: z.boolean().default(true),
      showEphemeralUserLine: z.boolean().default(true),
      transcriptSheet: z.boolean().default(true),
      showHints: z.boolean().default(true),
      showInCallSettings: z.boolean().default(true),
      allowCamera: z.boolean().default(false),
      showExerciseReminder: z.boolean().default(true),
      /** Show Retake on the results screen (practice hosts / local testing). */
      allowRetake: z.boolean().default(false),
    })
    .default({}),
  session: z
    .object({
      mode: z.enum(["practice", "assessment"]).default("practice"),
      /**
       * When true, learners cannot switch practice/assessment in the UI.
       * Set by hosts that pin mode in config or via `?mode=` (without modeUnlocked=1).
       */
      modeLocked: z.boolean().default(false),
      persistKeyPrefix: z.string().default("roleplay:session"),
    })
    .default({}),
  host: z
    .object({
      postMessage: z
        .object({
          targetOrigin: z.string().default("*"),
        })
        .default({}),
    })
    .default({}),
  events: z
    .object({
      emitTokensToHost: z.boolean().default(false),
    })
    .default({}),
  auth: z
    .object({
      /** BreatheCode login / attempt token (prop or `?token=`). */
      token: z.string().optional(),
      userId: z.string().optional(),
      attemptId: z.string().optional(),
      /** Assessment requires token; practice may be anonymous. */
      requireTokenForAssessment: z.boolean().default(true),
      /**
       * When true, embed hosts should gate behind BreatheCode login before mount.
       * Embed sets false on localhost so package picker / anonymous testing works.
       */
      requireLogin: z.boolean().default(true),
      /**
       * BreatheCode API host for `GET /v1/auth/user/me` (learner display name).
       * Empty string disables the profile lookup.
       */
      breathecodeApiUrl: z.string().default("https://breathecode.herokuapp.com"),
    })
    .default({}),
});

export type RoleplayConfig = z.infer<typeof RoleplayConfigSchema>;
export type RoleplayConfigInput = z.input<typeof RoleplayConfigSchema>;

export function defineConfig(config: RoleplayConfigInput): RoleplayConfig {
  return RoleplayConfigSchema.parse(config);
}

export const defaultRoleplayConfig: RoleplayConfig = RoleplayConfigSchema.parse({});

export function mergeRoleplayConfig(
  ...layers: Array<RoleplayConfigInput | undefined | null>
): RoleplayConfig {
  const merged: Record<string, unknown> = {};
  for (const layer of layers) {
    if (!layer) continue;
    deepMerge(merged, layer as Record<string, unknown>);
  }
  return RoleplayConfigSchema.parse(merged);
}

/**
 * Apply session-mode locks after merge.
 * Assessment: hints and retake off; token required unless local host testing.
 */
export function applySessionModeLocks(
  config: RoleplayConfig,
  options: { isLocalHostTesting?: boolean } = {},
): RoleplayConfig {
  if (config.session.mode !== "assessment") return config;
  return mergeRoleplayConfig(config, {
    ui: {
      showHints: false,
      allowRetake: false,
    },
    auth: {
      requireTokenForAssessment: options.isLocalHostTesting
        ? false
        : config.auth.requireTokenForAssessment,
    },
  });
}

function deepMerge(target: Record<string, unknown>, source: Record<string, unknown>) {
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) continue;
    if (
      value &&
      typeof value === "object" &&
      !Array.isArray(value) &&
      typeof target[key] === "object" &&
      target[key] !== null &&
      !Array.isArray(target[key])
    ) {
      deepMerge(target[key] as Record<string, unknown>, value as Record<string, unknown>);
    } else {
      target[key] = value;
    }
  }
}

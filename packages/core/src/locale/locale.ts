export const SUPPORTED_LOCALES = ["en", "es"] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

const LOCALE_ALIASES: Record<string, SupportedLocale> = {
  en: "en",
  "en-us": "en",
  "en-gb": "en",
  es: "es",
  "es-es": "es",
  "es-mx": "es",
  "es-us": "es",
  "es-419": "es",
};

/** Normalize raw locale tags to a supported session locale. */
export function normalizeLocale(raw: unknown, fallback: SupportedLocale = "en"): SupportedLocale {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  const lower = trimmed.toLowerCase();
  if (lower in LOCALE_ALIASES) return LOCALE_ALIASES[lower]!;
  const base = lower.split("-")[0] ?? "";
  if (base in LOCALE_ALIASES) return LOCALE_ALIASES[base]!;
  return fallback;
}

export function localeDisplayName(locale: SupportedLocale): string {
  return locale === "es" ? "Español" : "English";
}

/** Human language name for prompt instructions. */
export function localeSpeechLabel(locale: SupportedLocale): string {
  return locale === "es" ? "Spanish" : "English";
}

export function localeStorageKey(persistKeyPrefix: string): string {
  return `${persistKeyPrefix}:locale`;
}

export type ResolveSessionLocaleInput = {
  localeLocked?: boolean;
  configLocale?: unknown;
  queryLocale?: unknown;
  settingsOverride?: unknown;
  attemptLocale?: unknown;
};

/**
 * Resolve session locale.
 * When locked: query/config wins (Settings ignored).
 * When unlocked with an active restored attempt: attempt locale wins.
 * Otherwise: Settings → query → config → en.
 */
export function resolveSessionLocale(input: ResolveSessionLocaleInput): SupportedLocale {
  if (input.localeLocked) {
    return normalizeLocale(input.queryLocale ?? input.configLocale, "en");
  }
  if (input.attemptLocale != null && String(input.attemptLocale).trim()) {
    return normalizeLocale(input.attemptLocale, "en");
  }
  if (input.settingsOverride != null && String(input.settingsOverride).trim()) {
    return normalizeLocale(input.settingsOverride, "en");
  }
  return normalizeLocale(input.queryLocale ?? input.configLocale, "en");
}

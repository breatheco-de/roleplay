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

/** Match a raw locale tag to a supported locale, or null if unsupported. */
export function matchSupportedLocale(raw: unknown): SupportedLocale | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (lower in LOCALE_ALIASES) return LOCALE_ALIASES[lower]!;
  const base = lower.split("-")[0] ?? "";
  if (base in LOCALE_ALIASES) return LOCALE_ALIASES[base]!;
  return null;
}

/** Normalize raw locale tags to a supported session locale. */
export function normalizeLocale(raw: unknown, fallback: SupportedLocale = "en"): SupportedLocale {
  return matchSupportedLocale(raw) ?? fallback;
}

export type DetectBrowserLocaleInput = {
  /** Prefer these tags first (e.g. `navigator.languages`). */
  languages?: readonly string[] | null;
  /** HTTP `Accept-Language` header value. */
  acceptLanguage?: string | null;
};

function parseAcceptLanguage(header: string): string[] {
  return header
    .split(",")
    .map((part) => part.split(";")[0]?.trim() ?? "")
    .filter(Boolean);
}

/**
 * Pick the first supported locale from browser / Accept-Language candidates.
 * Returns null when nothing matches (caller should fall through to config/default).
 */
export function detectBrowserLocale(
  input: DetectBrowserLocaleInput = {},
): SupportedLocale | null {
  const candidates: string[] = [];

  if (input.languages != null) {
    candidates.push(...input.languages);
  } else if (typeof navigator !== "undefined") {
    if (navigator.languages?.length) candidates.push(...navigator.languages);
    else if (navigator.language) candidates.push(navigator.language);
  }

  if (input.acceptLanguage?.trim()) {
    candidates.push(...parseAcceptLanguage(input.acceptLanguage));
  }

  for (const tag of candidates) {
    const matched = matchSupportedLocale(tag);
    if (matched) return matched;
  }
  return null;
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
  /** Browser / Accept-Language detection (unlocked only). */
  browserLocale?: unknown;
};

/**
 * Resolve session locale.
 * When locked: query/config wins (Settings ignored).
 * When unlocked with an active restored attempt: attempt locale wins.
 * Otherwise: Settings → query → browser → config → en.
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
  if (input.queryLocale != null && String(input.queryLocale).trim()) {
    return normalizeLocale(input.queryLocale, "en");
  }
  if (input.browserLocale != null && String(input.browserLocale).trim()) {
    return normalizeLocale(input.browserLocale, "en");
  }
  return normalizeLocale(input.configLocale, "en");
}

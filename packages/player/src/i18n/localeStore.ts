import {
  localeStorageKey,
  normalizeLocale,
  type SupportedLocale,
} from "@breatheco-de/roleplay-core";

export function loadSettingsLocale(persistKeyPrefix: string): SupportedLocale | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(localeStorageKey(persistKeyPrefix));
    if (!raw) return null;
    return normalizeLocale(raw);
  } catch {
    return null;
  }
}

export function saveSettingsLocale(
  persistKeyPrefix: string,
  locale: SupportedLocale,
): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(localeStorageKey(persistKeyPrefix), locale);
  } catch {
    // ignore quota / private mode
  }
}

export function clearSettingsLocale(persistKeyPrefix: string): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.removeItem(localeStorageKey(persistKeyPrefix));
  } catch {
    // ignore
  }
}

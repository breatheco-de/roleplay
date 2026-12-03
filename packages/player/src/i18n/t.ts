import type { SupportedLocale } from "@breatheco-de/roleplay-core";
import { en, type MessageKey, type Messages } from "./messages/en.js";
import { es } from "./messages/es.js";

const catalogs: Record<SupportedLocale, Messages> = { en, es };

export function t(
  locale: SupportedLocale,
  key: MessageKey,
  vars?: Record<string, string | number>,
): string {
  const catalog = catalogs[locale] ?? en;
  let text = catalog[key] ?? en[key] ?? String(key);
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

export type { MessageKey };

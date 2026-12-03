import type { SupportedLocale } from "@breatheco-de/roleplay-core";
import { t } from "../i18n/t.js";

export type SessionModeLabel = "practice" | "assessment";

export function getSessionModeCopy(
  mode: SessionModeLabel,
  locale: SupportedLocale = "en",
) {
  const isAssessment = mode === "assessment";
  return {
    isAssessment,
    label: isAssessment ? t(locale, "mode.assessment") : t(locale, "mode.practice"),
    summary: isAssessment
      ? t(locale, "mode.assessmentSummary")
      : t(locale, "mode.practiceSummary"),
  } as const;
}

import type { RoleplayPackage, SupportedLocale } from "@breatheco-de/roleplay-core";
import { criteriaEs, checkpointsEs } from "./content/criteria.es.js";
import { packagesEs } from "./content/packages.es.js";

export type LocalizedPackageDisplay = {
  title: string;
  context: string;
  goals: string[];
  constraints: string[];
  openingText?: string;
  learnerCue?: string;
  criterionName: (id: string, fallback: string) => string;
  criterionDescription: (id: string, fallback: string) => string;
  checkpointLabel: (id: string, fallback: string) => string;
  checkpointDescription: (id: string, fallback: string) => string;
  hintText: (checkpointId: string, fallback: string) => string;
};

function warnMissing(key: string): void {
  if (typeof window === "undefined") return;
  const host = window.location.hostname;
  if (host !== "localhost" && host !== "127.0.0.1") return;
  console.warn("[i18n] missing display translation", key);
}

function criterionHelpers(locale: SupportedLocale, pkgId: string) {
  if (locale === "en") {
    return {
      criterionName: (_id: string, fallback: string) => fallback,
      criterionDescription: (_id: string, fallback: string) => fallback,
      checkpointLabel: (_id: string, fallback: string) => fallback,
      checkpointDescription: (_id: string, fallback: string) => fallback,
      hintText: (_id: string, fallback: string) => fallback,
    };
  }
  const pack = packagesEs[pkgId];
  return {
    criterionName: (id: string, fallback: string) => {
      const hit = criteriaEs[id]?.name;
      if (!hit) warnMissing(`criterion.name:${id}`);
      return hit ?? fallback;
    },
    criterionDescription: (id: string, fallback: string) => {
      const hit = criteriaEs[id]?.description;
      if (!hit) warnMissing(`criterion.description:${id}`);
      return hit ?? fallback;
    },
    checkpointLabel: (id: string, fallback: string) => {
      const hit = checkpointsEs[id]?.label;
      if (!hit) warnMissing(`checkpoint.label:${id}`);
      return hit ?? fallback;
    },
    checkpointDescription: (id: string, fallback: string) => {
      const hit = checkpointsEs[id]?.description;
      if (!hit) warnMissing(`checkpoint.description:${id}`);
      return hit ?? fallback;
    },
    hintText: (id: string, fallback: string) => {
      const hit = pack?.hints?.[id] ?? checkpointsEs[id]?.hint;
      if (!hit) warnMissing(`hint:${pkgId}:${id}`);
      return hit ?? fallback;
    },
  };
}

/**
 * Read learner-facing strings from a session package that was already
 * locale-overlaid + `{{token}}`-interpolated at boot.
 */
export function displayFromSessionPackage(
  pkg: RoleplayPackage,
  locale: SupportedLocale,
): LocalizedPackageDisplay {
  return {
    title: pkg.title,
    context: pkg.scenario.context,
    goals: [...pkg.scenario.goals],
    constraints: [...pkg.scenario.constraints],
    openingText: pkg.opening?.text,
    learnerCue: pkg.opening?.learnerCue,
    ...criterionHelpers(locale, pkg.id),
  };
}

/** UI-only localization of learner-facing package strings. Canonical pkg stays untouched. */
export function localizePackageForDisplay(
  pkg: RoleplayPackage,
  locale: SupportedLocale,
): LocalizedPackageDisplay {
  if (locale === "en") {
    return {
      title: pkg.title,
      context: pkg.scenario.context,
      goals: [...pkg.scenario.goals],
      constraints: [...pkg.scenario.constraints],
      openingText: pkg.opening?.text,
      learnerCue: pkg.opening?.learnerCue,
      ...criterionHelpers("en", pkg.id),
    };
  }

  const pack = packagesEs[pkg.id];
  if (!pack) warnMissing(`package:${pkg.id}`);

  return {
    title: pack?.title ?? pkg.title,
    context: pack?.context ?? pkg.scenario.context,
    goals: pack?.goals ?? [...pkg.scenario.goals],
    constraints: pack?.constraints ?? [...pkg.scenario.constraints],
    openingText: pack?.openingText ?? pkg.opening?.text,
    learnerCue: pack?.learnerCue ?? pkg.opening?.learnerCue,
    ...criterionHelpers(locale, pkg.id),
  };
}

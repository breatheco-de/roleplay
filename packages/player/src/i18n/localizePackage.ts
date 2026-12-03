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
      criterionName: (_id, fallback) => fallback,
      criterionDescription: (_id, fallback) => fallback,
      checkpointLabel: (_id, fallback) => fallback,
      checkpointDescription: (_id, fallback) => fallback,
      hintText: (_id, fallback) => fallback,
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
    criterionName: (id, fallback) => {
      const hit = criteriaEs[id]?.name;
      if (!hit) warnMissing(`criterion.name:${id}`);
      return hit ?? fallback;
    },
    criterionDescription: (id, fallback) => {
      const hit = criteriaEs[id]?.description;
      if (!hit) warnMissing(`criterion.description:${id}`);
      return hit ?? fallback;
    },
    checkpointLabel: (id, fallback) => {
      const hit = checkpointsEs[id]?.label;
      if (!hit) warnMissing(`checkpoint.label:${id}`);
      return hit ?? fallback;
    },
    checkpointDescription: (id, fallback) => {
      const hit = checkpointsEs[id]?.description;
      if (!hit) warnMissing(`checkpoint.description:${id}`);
      return hit ?? fallback;
    },
    hintText: (id, fallback) => {
      const hit = pack?.hints?.[id] ?? checkpointsEs[id]?.hint;
      if (!hit) warnMissing(`hint:${pkg.id}:${id}`);
      return hit ?? fallback;
    },
  };
}

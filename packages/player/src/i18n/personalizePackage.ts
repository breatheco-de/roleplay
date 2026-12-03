import {
  interpolatePackage,
  type InterpolatePackageVars,
  type RoleplayPackage,
} from "@breatheco-de/roleplay-core";
import type { LocalizedPackageDisplay } from "./localizePackage.js";

/** Copy learner-facing localized strings onto a package clone (prompts stay EN unless overlaid). */
export function applyLocalizedDisplayToPackage(
  pkg: RoleplayPackage,
  display: LocalizedPackageDisplay,
): RoleplayPackage {
  return {
    ...pkg,
    title: display.title,
    scenario: {
      ...pkg.scenario,
      context: display.context,
      goals: [...display.goals],
      constraints: [...display.constraints],
    },
    opening: pkg.opening
      ? {
          ...pkg.opening,
          text: display.openingText?.trim() || pkg.opening.text,
          learnerCue:
            display.learnerCue?.trim() || pkg.opening.learnerCue,
        }
      : pkg.opening,
  };
}

/** Apply locale display overlay then `{{token}}` interpolation for session runtime. */
export function personalizePackageForSession(
  pkg: RoleplayPackage,
  display: LocalizedPackageDisplay,
  vars: InterpolatePackageVars,
): RoleplayPackage {
  return interpolatePackage(applyLocalizedDisplayToPackage(pkg, display), vars);
}

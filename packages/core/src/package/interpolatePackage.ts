import type { RoleplayPackage } from "./schema.js";

/** Allowed `{{token}}` names in fixtures and localized overlays. */
export const PACKAGE_TEMPLATE_TOKENS = [
  "learnerName",
  "learnerFirstName",
  "npcName",
] as const;

export type PackageTemplateToken = (typeof PACKAGE_TEMPLATE_TOKENS)[number];

const TOKEN_SET = new Set<string>(PACKAGE_TEMPLATE_TOKENS);

/** Matches `{{tokenName}}` (no spaces). */
export const PACKAGE_TEMPLATE_TOKEN_RE = /\{\{([a-zA-Z][a-zA-Z0-9_]*)\}\}/g;

export type InterpolatePackageVars = {
  learnerName?: string;
  npcName?: string;
  /** Extra placeholders treated as "not a real learner name" (e.g. localized You). */
  genericLearnerNames?: string[];
};

export type FindUnknownTemplateTokensResult = {
  token: string;
  /** Snippet of surrounding text for diagnostics. */
  context: string;
};

function firstNameFrom(full: string): string {
  const trimmed = full.trim();
  if (!trimmed) return "";
  return trimmed.split(/\s+/)[0] ?? trimmed;
}

/** True when we should omit vocatives instead of saying "You" / "Tú". */
export function isRealLearnerName(
  name: string | undefined,
  genericNames: string[] = [],
): boolean {
  const n = name?.trim() ?? "";
  if (!n) return false;
  const generics = new Set(
    ["You", "Tú", "Tu", ...genericNames].map((g) => g.trim().toLowerCase()),
  );
  return !generics.has(n.toLowerCase());
}

/**
 * After empty learner-name substitution, clean leftover vocative glue
 * ("Hi — I'm" → "I'm", "Hola,  " → cleaned).
 */
export function cleanupEmptyVocative(text: string): string {
  let out = text;
  // "Hi {{empty}} — " / "Hello — " at start
  out = out.replace(/^(Hi|Hello|Hey|Hola)\s*[—–\-:,]?\s+/i, "");
  // Leading em/en dash or comma left after empty name mid-sentence start
  out = out.replace(/^[—–\-:,]\s+/, "");
  // Collapse spaces around dashes that lost a name: "  — " → " — " then trim doubles
  out = out.replace(/[ \t]{2,}/g, " ");
  out = out.replace(/\s+([—–])/g, " $1");
  out = out.replace(/([—–])\s+/g, "$1 ");
  return out.trim();
}

export function interpolateTemplateString(
  text: string,
  vars: {
    learnerName: string;
    learnerFirstName: string;
    npcName: string;
    omitLearnerVocative: boolean;
  },
): string {
  const replaced = text.replace(PACKAGE_TEMPLATE_TOKEN_RE, (match, raw: string) => {
    if (!TOKEN_SET.has(raw)) return match;
    if (raw === "learnerName") {
      return vars.omitLearnerVocative ? "" : vars.learnerName;
    }
    if (raw === "learnerFirstName") {
      return vars.omitLearnerVocative ? "" : vars.learnerFirstName;
    }
    if (raw === "npcName") return vars.npcName;
    return match;
  });
  return vars.omitLearnerVocative ? cleanupEmptyVocative(replaced) : replaced;
}

/** Collect unknown or malformed `{{…}}` occurrences in a string. */
export function findUnknownTemplateTokens(
  text: string,
): FindUnknownTemplateTokensResult[] {
  const found: FindUnknownTemplateTokensResult[] = [];
  const braceBlocks = /\{\{[^}]*\}\}/g;
  let m: RegExpExecArray | null;
  while ((m = braceBlocks.exec(text)) !== null) {
    const block = m[0];
    const exact = /^\{\{([a-zA-Z][a-zA-Z0-9_]*)\}\}$/.exec(block);
    const tokenName = exact?.[1];
    if (tokenName && TOKEN_SET.has(tokenName)) continue;
    const start = Math.max(0, m.index - 20);
    const end = Math.min(text.length, m.index + block.length + 20);
    found.push({
      token: tokenName ?? block,
      context: text.slice(start, end),
    });
  }
  return found;
}

function mapStringsInPackage(
  pkg: RoleplayPackage,
  map: (s: string) => string,
): RoleplayPackage {
  const characters = pkg.characters.map((c) => ({
    ...c,
    persona: map(c.persona),
    // hiddenFacts intentionally not interpolated
  }));

  const modeOverrides = pkg.modeOverrides
    ? {
        practice: pkg.modeOverrides.practice
          ? {
              persona: pkg.modeOverrides.practice.persona
                ? map(pkg.modeOverrides.practice.persona)
                : undefined,
              instructions: pkg.modeOverrides.practice.instructions
                ? map(pkg.modeOverrides.practice.instructions)
                : undefined,
            }
          : undefined,
        assessment: pkg.modeOverrides.assessment
          ? {
              persona: pkg.modeOverrides.assessment.persona
                ? map(pkg.modeOverrides.assessment.persona)
                : undefined,
              instructions: pkg.modeOverrides.assessment.instructions
                ? map(pkg.modeOverrides.assessment.instructions)
                : undefined,
            }
          : undefined,
      }
    : undefined;

  return {
    ...pkg,
    instructions: pkg.instructions ? map(pkg.instructions) : pkg.instructions,
    scenario: {
      ...pkg.scenario,
      context: map(pkg.scenario.context),
      goals: pkg.scenario.goals.map(map),
      constraints: pkg.scenario.constraints.map(map),
    },
    characters,
    modeOverrides,
    opening: pkg.opening
      ? {
          ...pkg.opening,
          text: map(pkg.opening.text),
          learnerCue: pkg.opening.learnerCue
            ? map(pkg.opening.learnerCue)
            : pkg.opening.learnerCue,
        }
      : pkg.opening,
  };
}

/**
 * Replace `{{learnerName}}`, `{{learnerFirstName}}`, `{{npcName}}` in dialogue/prompt fields.
 * Unknown tokens are left as-is (runtime fail soft).
 */
export function interpolatePackage(
  pkg: RoleplayPackage,
  vars: InterpolatePackageVars = {},
): RoleplayPackage {
  const rawLearner = vars.learnerName?.trim() ?? "";
  const omitLearnerVocative = !isRealLearnerName(
    rawLearner,
    vars.genericLearnerNames,
  );
  const learnerName = omitLearnerVocative ? "" : rawLearner;
  const learnerFirstName = omitLearnerVocative ? "" : firstNameFrom(rawLearner);
  const npcName =
    vars.npcName?.trim() ||
    pkg.characters[0]?.name?.trim() ||
    "Counterpart";

  return mapStringsInPackage(pkg, (s) =>
    interpolateTemplateString(s, {
      learnerName,
      learnerFirstName,
      npcName,
      omitLearnerVocative,
    }),
  );
}

/** Scan a package (already localized overlays merged in) for illegal template tokens. */
export function findUnknownTemplateTokensInPackage(
  pkg: RoleplayPackage,
): FindUnknownTemplateTokensResult[] {
  const out: FindUnknownTemplateTokensResult[] = [];
  const collect = (s: string | undefined) => {
    if (!s) return;
    out.push(...findUnknownTemplateTokens(s));
  };
  collect(pkg.instructions);
  collect(pkg.scenario.context);
  for (const g of pkg.scenario.goals) collect(g);
  for (const c of pkg.scenario.constraints) collect(c);
  collect(pkg.opening?.text);
  collect(pkg.opening?.learnerCue);
  for (const ch of pkg.characters) {
    collect(ch.persona);
  }
  for (const mode of ["practice", "assessment"] as const) {
    const o = pkg.modeOverrides?.[mode];
    collect(o?.persona);
    collect(o?.instructions);
  }
  return out;
}

import { describe, expect, it } from "vitest";
import { validateRoleplayPackage } from "@breatheco-de/roleplay-core";
import { localizePackageForDisplay } from "./localizePackage.js";

const pkg = validateRoleplayPackage({
  id: "spin-discovery",
  title: "SPIN Discovery — Ops VP cold call",
  locale: "en",
  scenario: {
    context: "English context",
    goals: ["Goal A"],
    constraints: ["No pitch"],
  },
  characters: [
    {
      id: "alex",
      name: "Alex",
      role: "VP",
      persona: "Direct",
      hiddenFacts: [],
    },
  ],
  checkpoints: [
    {
      id: "discovery",
      label: "Discovery",
      description: "Problem explored",
      criterionIds: ["problem"],
      hint: "Ask about SLA",
    },
  ],
  rubric: {
    scaleMin: 1,
    scaleMax: 5,
    criteria: [
      {
        id: "problem",
        name: "Problem questions",
        description: "Surfaces difficulties",
        weight: 1,
        levels: [{ score: 5, description: "Strong" }],
      },
    ],
  },
  opening: {
    speaker: "npc",
    text: "English opening",
    learnerCue: "English cue",
  },
});

describe("localizePackageForDisplay", () => {
  it("returns English as-authored for en", () => {
    const d = localizePackageForDisplay(pkg, "en");
    expect(d.title).toBe(pkg.title);
    expect(d.openingText).toBe("English opening");
    expect(d.criterionName("problem", "Problem questions")).toBe("Problem questions");
  });

  it("localizes spin-discovery for es and falls back for unknown ids", () => {
    const d = localizePackageForDisplay(pkg, "es");
    expect(d.title).toContain("SPIN");
    expect(d.openingText).toMatch(/Alex Rivera/);
    expect(d.criterionName("problem", "Problem questions")).not.toBe("Problem questions");
    expect(d.criterionName("unknown_id", "Fallback")).toBe("Fallback");
  });

  it("localizes ai-eng-project-story opening for es", () => {
    const aiPkg = validateRoleplayPackage({
      ...pkg,
      id: "ai-eng-project-story",
      title: "LOPRP — AI Engineering project story",
      opening: {
        speaker: "npc",
        text: "Thanks for making time.",
        learnerCue: "You're the candidate.",
      },
    });
    const d = localizePackageForDisplay(aiPkg, "es");
    expect(d.openingText).toMatch(/Priya Okonkwo/);
    expect(d.openingText).toMatch(/\{\{learnerFirstName\}\}/);
    expect(d.learnerCue).toMatch(/candidato/i);
    expect(d.criterionName("limit", "Limit")).toBe("Límite");
  });
});

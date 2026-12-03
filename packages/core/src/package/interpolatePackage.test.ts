import { describe, expect, it } from "vitest";
import type { RoleplayPackage } from "./schema.js";
import {
  cleanupEmptyVocative,
  findUnknownTemplateTokens,
  findUnknownTemplateTokensInPackage,
  interpolatePackage,
  interpolateTemplateString,
  isRealLearnerName,
} from "./interpolatePackage.js";

const basePkg: RoleplayPackage = {
  id: "t",
  title: "T",
  locale: "en",
  supportedModes: ["practice"],
  scenario: {
    context: "Context for {{learnerName}} with {{npcName}}.",
    goals: ["Goal {{learnerFirstName}}"],
    constraints: ["No {{unknownToken}} here is still scanned"],
  },
  characters: [
    {
      id: "p",
      name: "Priya Okonkwo",
      role: "HM",
      persona: "Address {{learnerFirstName}} when natural.",
      hiddenFacts: ["Secret {{learnerName}} stays literal in hidden"],
    },
  ],
  checkpoints: [],
  rubric: {
    criteria: [
      {
        id: "c1",
        name: "C",
        description: "d",
        weight: 1,
        levels: [{ score: 1, description: "L" }],
      },
    ],
  },
  instructions: "You are {{npcName}}. Candidate is {{learnerFirstName}}.",
  opening: {
    speaker: "npc",
    text: "Hi {{learnerFirstName}} — I'm {{npcName}}. Ready?",
    learnerCue: "You're {{learnerName}}.",
  },
  modeOverrides: {
    assessment: {
      instructions: "In assessment, still use {{learnerFirstName}}.",
    },
  },
};

describe("isRealLearnerName", () => {
  it("rejects empty and You/Tú", () => {
    expect(isRealLearnerName("")).toBe(false);
    expect(isRealLearnerName("You")).toBe(false);
    expect(isRealLearnerName("Tú")).toBe(false);
    expect(isRealLearnerName("Ana")).toBe(true);
  });
});

describe("cleanupEmptyVocative", () => {
  it("strips Hi — after empty name", () => {
    expect(cleanupEmptyVocative("Hi  — I'm Priya.")).toBe("I'm Priya.");
  });
});

describe("interpolateTemplateString", () => {
  it("replaces known tokens", () => {
    expect(
      interpolateTemplateString("Hi {{learnerFirstName}} — {{npcName}}", {
        learnerName: "Ana Ruiz",
        learnerFirstName: "Ana",
        npcName: "Priya",
        omitLearnerVocative: false,
      }),
    ).toBe("Hi Ana — Priya");
  });

  it("leaves unknown tokens literal", () => {
    expect(
      interpolateTemplateString("{{foo}} {{npcName}}", {
        learnerName: "Ana",
        learnerFirstName: "Ana",
        npcName: "Priya",
        omitLearnerVocative: false,
      }),
    ).toBe("{{foo}} Priya");
  });

  it("omits learner vocative when requested", () => {
    expect(
      interpolateTemplateString("Hi {{learnerFirstName}} — I'm {{npcName}}.", {
        learnerName: "",
        learnerFirstName: "",
        npcName: "Priya",
        omitLearnerVocative: true,
      }),
    ).toBe("I'm Priya.");
  });
});

describe("interpolatePackage", () => {
  it("interpolates dialogue fields and skips hiddenFacts", () => {
    const out = interpolatePackage(basePkg, {
      learnerName: "Ana Ruiz",
      npcName: "Priya Okonkwo",
    });
    expect(out.opening?.text).toBe(
      "Hi Ana — I'm Priya Okonkwo. Ready?",
    );
    expect(out.instructions).toContain("Priya Okonkwo");
    expect(out.characters[0]?.hiddenFacts[0]).toContain("{{learnerName}}");
    expect(out.modeOverrides?.assessment?.instructions).toContain("Ana");
  });

  it("omits vocative when learner name is generic", () => {
    const out = interpolatePackage(basePkg, { learnerName: "You" });
    expect(out.opening?.text).toMatch(/^I'm Priya Okonkwo/);
    expect(out.opening?.text).not.toMatch(/You/);
  });

  it("defaults npcName from package character", () => {
    const out = interpolatePackage(basePkg, { learnerName: "Ana" });
    expect(out.opening?.text).toContain("Priya Okonkwo");
  });
});

describe("findUnknownTemplateTokens", () => {
  it("flags unknown and accepts allowlist", () => {
    expect(findUnknownTemplateTokens("Hi {{learnerFirstName}}")).toEqual([]);
    expect(findUnknownTemplateTokens("{{nope}}").map((x) => x.token)).toEqual([
      "nope",
    ]);
  });
});

describe("findUnknownTemplateTokensInPackage", () => {
  it("scans constraints for unknown tokens", () => {
    const hits = findUnknownTemplateTokensInPackage(basePkg);
    expect(hits.some((h) => h.token === "unknownToken")).toBe(true);
  });
});

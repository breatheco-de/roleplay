import { describe, expect, it } from "vitest";
import { validateRoleplayPackage } from "../package/schema.js";
import {
  ASSESSMENT_MODE_POLICY,
  PRACTICE_MODE_POLICY,
  getModePolicyOverlay,
} from "./modePolicy.js";
import { buildTurnMessages } from "./turnPrompt.js";

const basePkg = validateRoleplayPackage({
  id: "star-behavioral",
  title: "STAR",
  scenario: {
    context: "Interview",
    goals: ["Tell a story"],
    constraints: [],
  },
  characters: [
    {
      id: "morgan",
      name: "Morgan",
      role: "Hiring Manager",
      persona: "Curious digger",
      hiddenFacts: [],
    },
  ],
  checkpoints: [],
  rubric: {
    scaleMin: 1,
    scaleMax: 5,
    criteria: [
      {
        id: "situation",
        name: "Situation",
        description: "",
        weight: 1,
        levels: [{ score: 1, description: "Vague" }],
      },
    ],
  },
  instructions: "Prefer deepening this story.",
  modeOverrides: {
    assessment: {
      persona: "Scarce patience",
      instructions: "Wrap after two clarifiers.",
    },
  },
});

describe("modePolicy", () => {
  it("returns assessment and practice overlays", () => {
    expect(getModePolicyOverlay("assessment")).toBe(ASSESSMENT_MODE_POLICY);
    expect(getModePolicyOverlay("practice")).toBe(PRACTICE_MODE_POLICY);
    expect(ASSESSMENT_MODE_POLICY).toContain("one or two short clarifiers");
    expect(ASSESSMENT_MODE_POLICY).toContain("Do not coach");
    expect(PRACTICE_MODE_POLICY).toContain("more conversational rope");
  });
});

describe("buildTurnMessages", () => {
  it("appends assessment overlay and merges overrides", () => {
    const messages = buildTurnMessages({
      pkg: basePkg,
      transcript: [],
      learnerText: "We had a conflict.",
      mode: "assessment",
    });
    const system = messages[0]?.content ?? "";
    expect(system).toContain(ASSESSMENT_MODE_POLICY);
    expect(system).toContain("Scarce patience");
    expect(system).toContain("Wrap after two clarifiers");
    expect(system).not.toContain("Curious digger");
    expect(system).toContain("override conflicting package notes");
  });

  it("appends practice overlay and keeps base persona", () => {
    const messages = buildTurnMessages({
      pkg: basePkg,
      transcript: [],
      learnerText: "We had a conflict.",
      mode: "practice",
    });
    const system = messages[0]?.content ?? "";
    expect(system).toContain(PRACTICE_MODE_POLICY);
    expect(system).toContain("Curious digger");
    expect(system).toContain("Prefer deepening this story");
  });

  it("defaults mode to practice", () => {
    const messages = buildTurnMessages({
      pkg: basePkg,
      transcript: [],
      learnerText: "Hello",
    });
    expect(messages[0]?.content).toContain(PRACTICE_MODE_POLICY);
  });
});

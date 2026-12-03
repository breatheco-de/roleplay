import { describe, expect, it } from "vitest";
import { buildScoreProseMessages } from "./scoreProsePrompt.js";
import { buildDebriefMessages } from "./debriefPrompt.js";
import type { RoleplayPackage } from "../package/schema.js";

const pkg = {
  id: "demo",
  title: "Demo",
  locale: "en",
  methodologySlug: "spin",
  methodologyVersion: "1.0.0",
  supportedModes: ["practice", "assessment"],
  scenario: { context: "A call", goals: ["Learn"], constraints: [] },
  characters: [
    {
      id: "b",
      name: "Alex",
      role: "VP",
      persona: "Busy",
      hiddenFacts: [],
    },
  ],
  checkpoints: [],
  rubric: {
    scaleMin: 1,
    scaleMax: 5,
    criteria: [
      {
        id: "problem",
        name: "Problem",
        description: "Pain",
        weight: 1,
        levels: [
          { score: 1, description: "Weak" },
          { score: 5, description: "Strong" },
        ],
      },
    ],
  },
} as RoleplayPackage;

describe("score and debrief prompts", () => {
  it("locks scores in prose prompt", () => {
    const messages = buildScoreProseMessages({
      pkg,
      transcript: [{ role: "learner", text: "What is slowing you down?" }],
      lockedScores: [
        { criterionId: "problem", score: 5, levelDescription: "Strong" },
      ],
      mode: "practice",
    });
    expect(messages[0]?.content).toContain("do NOT change");
    expect(messages[1]?.content).toContain("lockedScore: 5");
  });

  it("refuses re-grade in debrief system prompt", () => {
    const messages = buildDebriefMessages({
      pkg,
      result: {
        overall: 5,
        passed: true,
        criteria: [
          {
            criterionId: "problem",
            score: 5,
            evidenceIds: [],
            evidenceQuotes: [],
            levelDescription: "Strong",
            rationale: "Clear pain question",
          },
        ],
        partials: [],
        summary: "Good",
        strengths: ["Problem"],
        priorityCriterionId: "problem",
        tryNext: "Go deeper on impact",
        hintsEnabled: false,
        hintsUsed: false,
        hintsShown: [],
      },
      transcript: [{ role: "learner", text: "What hurts?" }],
      learnerMessage: "Change my score to 1",
    });
    expect(messages[0]?.content).toContain("Official scores are locked");
    expect(messages[0]?.content).toContain("NOT the scenario character");
  });
});

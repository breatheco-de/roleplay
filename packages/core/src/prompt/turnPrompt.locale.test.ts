import { describe, expect, it } from "vitest";
import { validateRoleplayPackage } from "../package/schema.js";
import { JEV_CROSS_LANGUAGE_OVERLAY, buildJevScoreQuestion } from "../rubric/jevMap.js";
import { buildTurnMessages } from "./turnPrompt.js";
import { buildScoreProseMessages } from "./scoreProsePrompt.js";
import { buildDebriefMessages } from "./debriefPrompt.js";

const pkg = validateRoleplayPackage({
  id: "demo",
  title: "Demo",
  locale: "en",
  scenario: { context: "Ctx", goals: ["G"], constraints: [] },
  characters: [
    {
      id: "n1",
      name: "Alex",
      role: "VP",
      persona: "Brief",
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
        description: "Surfaces pain",
        weight: 1,
        levels: [
          { score: 1, description: "Weak" },
          { score: 5, description: "Strong" },
        ],
      },
    ],
  },
});

describe("locale-aware prompts", () => {
  it("instructs Spanish speech and language-switch nudge", () => {
    const system =
      buildTurnMessages({
        pkg,
        transcript: [],
        learnerText: "Hola",
        locale: "es",
        localeJustChanged: true,
      })[0]?.content ?? "";
    expect(system).toContain("Spanish");
    expect(system).toContain("switched the session language");
    expect(system).toContain("Do not scold");
  });

  it("writes score prose in Spanish", () => {
    const system =
      buildScoreProseMessages({
        pkg,
        transcript: [{ role: "learner", text: "Hola" }],
        lockedScores: [
          { criterionId: "problem", score: 5, levelDescription: "Strong" },
        ],
        locale: "es",
      })[0]?.content ?? "";
    expect(system).toContain("Spanish");
    expect(system).toContain("do not translate quotes");
  });

  it("debriefs in Spanish", () => {
    const system =
      buildDebriefMessages({
        pkg,
        result: {
          overall: 4,
          passed: true,
          criteria: [
            {
              criterionId: "problem",
              score: 5,
              evidenceIds: [],
              levelDescription: "Strong",
            },
          ],
          summary: "Bien",
          tryNext: "Profundiza",
        },
        transcript: [],
        learnerMessage: "¿Por qué?",
        locale: "es",
      })[0]?.content ?? "";
    expect(system).toContain("Reply in Spanish");
  });

  it("includes Jev cross-language overlay", () => {
    const q = buildJevScoreQuestion(pkg.rubric.criteria[0]!);
    expect(q.instructions).toContain(JEV_CROSS_LANGUAGE_OVERLAY);
  });
});

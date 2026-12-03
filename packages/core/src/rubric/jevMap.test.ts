import { describe, expect, it } from "vitest";
import {
  buildJevScoreQuestion,
  criterionScoreFromJev,
} from "./jevMap.js";
import { mapJevScoreToLevel } from "./merge.js";

const criterion = {
  id: "problem",
  name: "Problem questions",
  description: "Surfaces real pain",
  weight: 1,
  levels: [
    { score: 1, description: "Weak" },
    { score: 3, description: "OK" },
    { score: 5, description: "Strong" },
  ],
};

describe("jevMap", () => {
  it("builds score questions from rubric levels", () => {
    const q = buildJevScoreQuestion(criterion);
    expect(q.type).toBe("score");
    expect(q.criteria).toEqual(["Weak", "OK", "Strong"]);
    expect(q.instructions).toContain("Problem questions");
    expect(q.instructions).toContain("Score by meaning");
  });

  it("maps Jev weighted index to package scores", () => {
    expect(mapJevScoreToLevel(criterion, 0).score).toBe(1);
    expect(mapJevScoreToLevel(criterion, 1).score).toBe(3);
    expect(mapJevScoreToLevel(criterion, 2).score).toBe(5);
    expect(mapJevScoreToLevel(criterion, 1.6).score).toBe(5);
  });

  it("builds criterion scores from Jev", () => {
    const scored = criterionScoreFromJev({
      criterion,
      jevWeightedIndex: 2,
    });
    expect(scored.score).toBe(5);
    expect(scored.levelDescription).toBe("Strong");
    expect(scored.criterionId).toBe("problem");
  });
});

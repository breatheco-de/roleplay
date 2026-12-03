import type { Rubric, RubricCriterion } from "./types.js";
import { mapJevScoreToLevel } from "./merge.js";
import type { CriterionScore } from "./types.js";

export type JevScoreQuestion = {
  type: "score";
  instructions: string;
  criteria: string[];
};

const JEV_INSTRUCTION_WRAPPER =
  "Score the learner on this behavior using only the conversation transcript. Use the ordered levels below (worst to best). Do not invent criteria outside these levels.";

/** Always-safe overlay so Spanish (or other) transcripts grade against English levels. */
export const JEV_CROSS_LANGUAGE_OVERLAY =
  "Transcript may be in Spanish or another language. Score by meaning against the English levels below. Do not penalize language choice or invent a different rubric.";

/** Build a Jev `score` question from one rubric criterion. */
export function buildJevScoreQuestion(criterion: RubricCriterion): JevScoreQuestion {
  const levels = [...criterion.levels].sort((a, b) => a.score - b.score);
  return {
    type: "score",
    instructions: [
      JEV_INSTRUCTION_WRAPPER,
      JEV_CROSS_LANGUAGE_OVERLAY,
      "",
      `Behavior: ${criterion.name}`,
      criterion.description,
    ].join("\n"),
    criteria: levels.map((l) => l.description),
  };
}

/** Build Jev questions map keyed by criterion id. */
export function buildJevQuestionsForRubric(
  rubric: Rubric,
): Record<string, JevScoreQuestion> {
  const out: Record<string, JevScoreQuestion> = {};
  for (const c of rubric.criteria) {
    out[c.id] = buildJevScoreQuestion(c);
  }
  return out;
}

export type JevStatePayload = {
  title: string;
  context: string;
  goals: string[];
  transcript: Array<{ role: string; text: string }>;
};

export function buildJevState(input: {
  title: string;
  context: string;
  goals: string[];
  transcript: Array<{ role: string; text: string }>;
}): JevStatePayload {
  return {
    title: input.title,
    context: input.context,
    goals: input.goals,
    transcript: input.transcript.map((t) => ({
      role: t.role,
      text: t.text,
    })),
  };
}

/** Convert a Jev weighted level index into a CriterionScore (scores only; no prose). */
export function criterionScoreFromJev(input: {
  criterion: RubricCriterion;
  jevWeightedIndex: number;
  evidenceIds?: string[];
}): CriterionScore {
  const mapped = mapJevScoreToLevel(input.criterion, input.jevWeightedIndex);
  return {
    criterionId: input.criterion.id,
    score: mapped.score,
    evidenceIds: input.evidenceIds ?? ["jev"],
    evidenceQuotes: [],
    levelDescription: mapped.levelDescription,
  };
}

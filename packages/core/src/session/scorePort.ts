import type { CriterionScore, RubricResult } from "../rubric/types.js";
import type { TranscriptMessage } from "./persistence.js";
import type { RoleplayPackage } from "../package/schema.js";
import type { SessionMode } from "../package/schema.js";

export type ScoreFinalProgress = {
  onCriterion?: (criterion: CriterionScore) => void;
};

export type ScoreFinalInput = {
  pkg: RoleplayPackage;
  transcript: TranscriptMessage[];
  mode: SessionMode;
  hintsShown: string[];
  attemptId: string;
  /** Learner presentation locale for prose copy. */
  locale?: "en" | "es";
};

/**
 * Runs progressive final grading. Must call onCriterion as each score arrives,
 * then resolve with a fully validated RubricResult (without hint stamps —
 * SessionController applies stampHints).
 */
export type ScoreFinalFn = (
  input: ScoreFinalInput,
  progress?: ScoreFinalProgress,
) => Promise<RubricResult>;

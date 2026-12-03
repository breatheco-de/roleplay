import type {
  CriterionScore,
  Rubric,
  RubricCriterion,
  RubricPartialResult,
  RubricResult,
} from "./types.js";

export function mergeRubricPartials(
  rubric: Rubric,
  partials: RubricPartialResult[],
  finalSlice: CriterionScore[] = [],
  extras?: Partial<
    Pick<RubricResult, "summary" | "strengths" | "priorityCriterionId" | "tryNext">
  >,
): RubricResult {
  const byId = new Map<string, CriterionScore>();
  for (const partial of partials) {
    for (const c of partial.criteria) {
      byId.set(c.criterionId, c);
    }
  }
  for (const c of finalSlice) {
    byId.set(c.criterionId, normalizeCriterionScore(c));
  }

  const criteria: CriterionScore[] = rubric.criteria.map((criterion) => {
    const scored = byId.get(criterion.id);
    if (scored) return normalizeCriterionScore(scored);
    return {
      criterionId: criterion.id,
      score: rubric.scaleMin,
      evidenceIds: [],
      evidenceQuotes: [],
      levelDescription: undefined,
      rationale: undefined,
    };
  });

  const totalWeight = rubric.criteria.reduce((sum, c) => sum + c.weight, 0) || 1;
  const overall =
    criteria.reduce((sum, c) => {
      const weight = rubric.criteria.find((x) => x.id === c.criterionId)?.weight ?? 1;
      return sum + c.score * weight;
    }, 0) / totalWeight;

  const passRule = rubric.passRule;
  let passed = true;
  if (passRule?.minOverall !== undefined) {
    passed = passed && overall >= passRule.minOverall;
  }
  if (passRule?.requireNoZeros) {
    passed = passed && criteria.every((c) => c.score > 0);
  }
  if (passRule?.requiredCriterionIds?.length) {
    passed =
      passed &&
      passRule.requiredCriterionIds.every((id) => {
        const c = byId.get(id);
        return c !== undefined && c.score > (rubric.scaleMin ?? 0);
      });
  }

  return {
    overall: Math.round(overall * 100) / 100,
    passed,
    criteria,
    partials,
    summary: extras?.summary,
    strengths: extras?.strengths ?? [],
    priorityCriterionId: extras?.priorityCriterionId,
    tryNext: extras?.tryNext,
    hintsEnabled: false,
    hintsUsed: false,
    hintsShown: [],
  };
}

function normalizeCriterionScore(c: CriterionScore): CriterionScore {
  const rationale = c.rationale ?? c.feedback;
  return {
    ...c,
    evidenceIds: c.evidenceIds ?? [],
    evidenceQuotes: c.evidenceQuotes ?? [],
    rationale,
    feedback: c.feedback ?? rationale,
  };
}

/** Map Jev 0-based weighted level index to the nearest package level. */
export function mapJevScoreToLevel(
  criterion: RubricCriterion,
  jevWeightedIndex: number,
): { score: number; levelDescription: string; levelIndex: number } {
  const levels = [...criterion.levels].sort((a, b) => a.score - b.score);
  if (levels.length === 0) {
    throw new Error(`Criterion ${criterion.id} has no levels`);
  }
  const maxIdx = levels.length - 1;
  const clamped = Math.max(0, Math.min(maxIdx, jevWeightedIndex));
  const levelIndex = Math.round(clamped);
  const level = levels[Math.max(0, Math.min(maxIdx, levelIndex))]!;
  return {
    score: level.score,
    levelDescription: level.description,
    levelIndex,
  };
}

/**
 * Strict validation for a final grade: every rubric criterion present,
 * scores within scale, ids match. Throws with a short reason on failure.
 */
export function assertCompleteFinalScores(
  rubric: Rubric,
  criteria: CriterionScore[],
): void {
  const byId = new Map(criteria.map((c) => [c.criterionId, c]));
  for (const criterion of rubric.criteria) {
    const scored = byId.get(criterion.id);
    if (!scored) {
      throw new Error(`Missing score for criterion ${criterion.id}`);
    }
    if (scored.score < rubric.scaleMin || scored.score > rubric.scaleMax) {
      throw new Error(
        `Score out of scale for ${criterion.id}: ${scored.score} (expected ${rubric.scaleMin}-${rubric.scaleMax})`,
      );
    }
    const allowed = new Set(criterion.levels.map((l) => l.score));
    if (allowed.size > 0 && !allowed.has(scored.score)) {
      // Allow any in-scale number if levels are sparse (e.g. 1 and 5 only) —
      // prefer exact level scores when present.
      const nearestOk = [...allowed].some(
        (s) => Math.abs(s - scored.score) < 0.01,
      );
      if (!nearestOk && !Number.isFinite(scored.score)) {
        throw new Error(`Invalid score for ${criterion.id}`);
      }
    }
  }
  for (const c of criteria) {
    if (!rubric.criteria.some((r) => r.id === c.criterionId)) {
      throw new Error(`Unknown criterion id ${c.criterionId}`);
    }
  }
}

/** Stub heuristic: mark checkpoint criteria as mid-scale when checkpoint completes (telemetry only). */
export function stubPartialForCheckpoint(
  rubric: Rubric,
  checkpointId: string,
  at = Date.now(),
): RubricPartialResult {
  const mid = Math.ceil((rubric.scaleMin + rubric.scaleMax) / 2);
  return {
    checkpointId,
    at,
    criteria: rubric.criteria
      .filter((c) => c.checkpointId === checkpointId)
      .map((c) => ({
        criterionId: c.id,
        score: mid,
        evidenceIds: [`ckpt:${checkpointId}`],
        evidenceQuotes: [],
        levelDescription: undefined,
        rationale: undefined,
      })),
  };
}

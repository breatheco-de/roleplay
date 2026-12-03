import {
  assertCompleteFinalScores,
  buildScoreProseMessages,
  mergeRubricPartials,
  type CriterionScore,
  type RoleplayPackage,
  type RubricResult,
  type SessionMode,
  type TranscriptLine,
} from "@breatheco-de/roleplay-core";
import { scoreCriteriaWithJev } from "./jevScore";
import { completeOpenRouterJson, parseJsonObject } from "./openrouterJson";

type ProsePayload = {
  summary?: string;
  strengths?: string[];
  priorityCriterionId?: string;
  tryNext?: string;
  criteria?: Array<{
    criterionId: string;
    rationale?: string;
    evidenceQuotes?: string[];
    improvement?: string | null;
  }>;
};

export async function runFinalScorePipeline(input: {
  pkg: RoleplayPackage;
  transcript: TranscriptLine[];
  mode: SessionMode;
  hintsShown: string[];
  locale?: string;
  /** Same OpenRouter key for Jev Decisions + chat prose. */
  openrouterApiKey: string;
  openrouterModel: string;
  jevModel?: string;
  onCriterion?: (c: CriterionScore) => void;
}): Promise<RubricResult> {
  const scored = await scoreCriteriaWithJev({
    apiKey: input.openrouterApiKey,
    model: input.jevModel,
    pkg: input.pkg,
    transcript: input.transcript,
    onCriterion: input.onCriterion,
  });

  assertCompleteFinalScores(input.pkg.rubric, scored);

  const messages = buildScoreProseMessages({
    pkg: input.pkg,
    transcript: input.transcript,
    lockedScores: scored.map((c) => ({
      criterionId: c.criterionId,
      score: c.score,
      levelDescription: c.levelDescription,
    })),
    mode: input.mode,
    hintsShown: input.hintsShown,
    locale: input.locale,
  });

  const raw = await completeOpenRouterJson({
    apiKey: input.openrouterApiKey,
    model: input.openrouterModel,
    messages,
  });
  const prose = parseJsonObject<ProsePayload>(raw);

  const byProse = new Map(
    (prose.criteria ?? []).map((c) => [c.criterionId, c]),
  );

  for (const c of scored) {
    if (!byProse.has(c.criterionId)) {
      throw new Error(`Prose pass missing criterion ${c.criterionId}`);
    }
  }

  const enriched: CriterionScore[] = scored.map((c) => {
    const p = byProse.get(c.criterionId)!;
    const rationale = p.rationale?.trim() || undefined;
    return {
      ...c,
      rationale,
      feedback: rationale,
      evidenceQuotes: Array.isArray(p.evidenceQuotes) ? p.evidenceQuotes : [],
      improvement: p.improvement?.trim() || undefined,
    };
  });

  assertCompleteFinalScores(input.pkg.rubric, enriched);

  const priority = prose.priorityCriterionId?.trim();
  if (priority && !input.pkg.rubric.criteria.some((c) => c.id === priority)) {
    throw new Error(`Invalid priorityCriterionId: ${priority}`);
  }

  const strengths = (prose.strengths ?? []).slice(0, 2).map((s) => s.trim()).filter(Boolean);
  const summary = prose.summary?.trim();
  const tryNext = prose.tryNext?.trim();
  if (!summary || !tryNext) {
    throw new Error("Prose pass missing summary or tryNext");
  }

  return mergeRubricPartials(input.pkg.rubric, [], enriched, {
    summary,
    strengths,
    priorityCriterionId: priority,
    tryNext,
  });
}

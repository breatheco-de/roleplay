import {
  buildJevScoreQuestion,
  buildJevState,
  criterionScoreFromJev,
  type CriterionScore,
  type RoleplayPackage,
  type TranscriptLine,
} from "@breatheco-de/roleplay-core";

/** OpenRouter Decisions API — Jev billed to OPENROUTER_API_KEY. */
const JEV_URL = "https://openrouter.ai/api/alpha/decisions";

const DEFAULT_JEV_MODEL = "~typesafe/jev-latest";

type JevScoreAnswer = {
  type: "score";
  score: number;
  confidence?: number;
  legend?: Record<string, string>;
  probabilities?: Record<string, number>;
};

type JevResponse = {
  model?: string;
  answers?: Record<string, JevScoreAnswer>;
  usage?: { input_tokens?: number; output_tokens?: number; cost?: number };
  error?: string;
};

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  fn: (item: T) => Promise<R>,
  onResult?: (result: R) => void,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      const result = await fn(items[i]!);
      results[i] = result;
      onResult?.(result);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () =>
    worker(),
  );
  await Promise.all(workers);
  return results;
}

async function scoreOneCriterion(input: {
  apiKey: string;
  model: string;
  pkg: RoleplayPackage;
  transcript: TranscriptLine[];
  criterionId: string;
}): Promise<CriterionScore> {
  const criterion = input.pkg.rubric.criteria.find((c) => c.id === input.criterionId);
  if (!criterion) throw new Error(`Unknown criterion ${input.criterionId}`);

  const state = buildJevState({
    title: input.pkg.title,
    context: input.pkg.scenario.context,
    goals: input.pkg.scenario.goals,
    transcript: input.transcript,
  });
  const question = buildJevScoreQuestion(criterion);

  const res = await fetch(JEV_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://4geeks.com",
      "X-Title": "4Geeks Roleplay Embed",
    },
    body: JSON.stringify({
      model: input.model,
      state,
      questions: { [criterion.id]: question },
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(
      detail.slice(0, 400) || `Jev request failed (${res.status}) for ${criterion.id}`,
    );
  }

  const body = (await res.json()) as JevResponse;
  if (body.model) {
    console.info("[jevScore] model", body.model, "criterion", criterion.id);
  }
  const answer = body.answers?.[criterion.id];
  if (!answer || answer.type !== "score" || typeof answer.score !== "number") {
    throw new Error(`Jev returned no score for ${criterion.id}`);
  }

  return criterionScoreFromJev({
    criterion,
    jevWeightedIndex: answer.score,
    evidenceIds: ["jev"],
  });
}

/** Score each rubric criterion via OpenRouter Jev (one request per criterion). */
export async function scoreCriteriaWithJev(input: {
  apiKey: string;
  model?: string;
  pkg: RoleplayPackage;
  transcript: TranscriptLine[];
  concurrency?: number;
  onCriterion?: (c: CriterionScore) => void;
}): Promise<CriterionScore[]> {
  const model = input.model?.trim() || DEFAULT_JEV_MODEL;
  const ids = input.pkg.rubric.criteria.map((c) => c.id);
  return mapPool(
    ids,
    input.concurrency ?? 3,
    (criterionId) =>
      scoreOneCriterion({
        apiKey: input.apiKey,
        model,
        pkg: input.pkg,
        transcript: input.transcript,
        criterionId,
      }),
    input.onCriterion,
  );
}

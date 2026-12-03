import {
  RubricResultSchema,
  type CriterionScore,
  type RubricResult,
  type ScoreFinalFn,
} from "@breatheco-de/roleplay-core";
import type { ByokVendors } from "../vendors/byokStore";

/**
 * Progressive final grading against embed `/api/score` (NDJSON criterion + final).
 */
export function createHttpScoreFinal(input: {
  apiBaseUrl: string;
  getVendors?: () => ByokVendors | undefined;
}): ScoreFinalFn {
  const base = input.apiBaseUrl.replace(/\/$/, "");

  return async (scoreInput, progress) => {
    const res = await fetch(`${base}/api/score`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "final",
        package: scoreInput.pkg,
        transcript: scoreInput.transcript.map((t) => ({
          role: t.role,
          text: t.text,
        })),
        sessionMode: scoreInput.mode,
        hintsShown: scoreInput.hintsShown,
        locale: scoreInput.locale,
        vendors: input.getVendors?.(),
      }),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => null);
      const message =
        (errBody as { error?: string } | null)?.error ||
        `Score request failed (${res.status})`;
      throw new Error(message);
    }

    if (!res.body) throw new Error("Score response missing body");

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalResult: RubricResult | null = null;

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        let parsed: {
          type?: string;
          criterion?: CriterionScore;
          result?: RubricResult;
          error?: string;
        };
        try {
          parsed = JSON.parse(trimmed) as typeof parsed;
        } catch {
          continue;
        }
        if (parsed.type === "error") {
          throw new Error(parsed.error || "Scoring failed");
        }
        if (parsed.type === "rubric:criterion" && parsed.criterion) {
          progress?.onCriterion?.(parsed.criterion);
        }
        if (parsed.type === "rubric:final" && parsed.result) {
          finalResult = RubricResultSchema.parse(parsed.result);
        }
      }
    }

    if (!finalResult) throw new Error("Scoring completed without a final result");
    return finalResult;
  };
}

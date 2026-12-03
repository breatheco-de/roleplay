import type { RoleplayPackage, SessionMode } from "../package/schema.js";
import {
  localeSpeechLabel,
  normalizeLocale,
  type SupportedLocale,
} from "../locale/locale.js";
import type { CriterionScore } from "../rubric/types.js";
import type { ChatMessage, TranscriptLine } from "./turnPrompt.js";

export type ScoreProseLockedCriterion = Pick<
  CriterionScore,
  "criterionId" | "score" | "levelDescription"
>;

/** Build messages for the OpenRouter coach-prose pass (scores already locked). */
export function buildScoreProseMessages(input: {
  pkg: RoleplayPackage;
  transcript: TranscriptLine[];
  lockedScores: ScoreProseLockedCriterion[];
  mode?: SessionMode;
  hintsShown?: string[];
  locale?: SupportedLocale | string;
}): ChatMessage[] {
  const mode = input.mode === "assessment" ? "assessment" : "practice";
  const locale = normalizeLocale(input.locale ?? input.pkg.locale, "en");
  const speechLang = localeSpeechLabel(locale);
  const rubricLines = input.pkg.rubric.criteria
    .map((c) => {
      const locked = input.lockedScores.find((s) => s.criterionId === c.id);
      const levels = [...c.levels]
        .sort((a, b) => a.score - b.score)
        .map((l) => `    ${l.score}: ${l.description}`)
        .join("\n");
      return [
        `- id: ${c.id}`,
        `  name: ${c.name}`,
        `  description: ${c.description}`,
        `  lockedScore: ${locked?.score ?? "?"}`,
        `  lockedLevel: ${locked?.levelDescription ?? "?"}`,
        `  levels:`,
        levels,
      ].join("\n");
    })
    .join("\n");

  const transcriptBlock = input.transcript
    .map((t) => `${t.role}: ${t.text}`)
    .join("\n");

  const system = [
    "You are a concise skills coach writing debrief copy for a roleplay attempt.",
    "Scores for each behavior are already locked — do NOT change or re-score them.",
    "Use only the transcript and rubric. Prefer short verbatim quotes from the learner (or NPC when relevant).",
    "Keep evidenceQuotes exactly as spoken in the transcript language — do not translate quotes.",
    `Write summary, strengths, tryNext, rationale, and improvement in ${speechLang}.`,
    "If no usable quote exists for a criterion, omit evidenceQuotes for that row (empty array) and paraphrase briefly in rationale.",
    "Pick exactly one priorityCriterionId (the most important improvement). strengths: 0–2 short phrases.",
    "tryNext: one concrete next move the learner can try on the next attempt.",
    "Respond with a single JSON object only (no markdown fences) matching this shape:",
    "{",
    '  "summary": string,',
    '  "strengths": string[],',
    '  "priorityCriterionId": string,',
    '  "tryNext": string,',
    '  "criteria": [',
    "    {",
    '      "criterionId": string,',
    '      "rationale": string,',
    '      "evidenceQuotes": string[],',
    '      "improvement": string | null',
    "    }",
    "  ]",
    "}",
    "Include every locked criterion id exactly once in criteria.",
    `Session mode: ${mode}.`,
    `Learner-facing language: ${speechLang}.`,
    input.hintsShown?.length
      ? `Hints shown (ids): ${input.hintsShown.join(", ")}. Do not punish hint use in copy.`
      : "No hints were revealed.",
  ].join("\n");

  const user = [
    `Exercise: ${input.pkg.title}`,
    `Context: ${input.pkg.scenario.context}`,
    "",
    "Rubric + locked scores:",
    rubricLines,
    "",
    "Transcript:",
    transcriptBlock || "(empty)",
  ].join("\n");

  return [
    { role: "system", content: system },
    { role: "user", content: user },
  ];
}

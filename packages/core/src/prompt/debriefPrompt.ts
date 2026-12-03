import type { RoleplayPackage, SessionMode } from "../package/schema.js";
import {
  localeSpeechLabel,
  normalizeLocale,
  type SupportedLocale,
} from "../locale/locale.js";
import type { RubricResult } from "../rubric/types.js";
import type { ChatMessage, TranscriptLine } from "./turnPrompt.js";

export type DebriefChatTurn = {
  role: "user" | "assistant";
  content: string;
};

/** Rigid results coach — explains this attempt only; never re-grades or plays the NPC. */
export function buildDebriefMessages(input: {
  pkg: RoleplayPackage;
  result: RubricResult;
  transcript: TranscriptLine[];
  mode?: SessionMode;
  history?: DebriefChatTurn[];
  learnerMessage: string;
  locale?: SupportedLocale | string;
}): ChatMessage[] {
  const mode = input.mode === "assessment" ? "assessment" : "practice";
  const locale = normalizeLocale(input.locale ?? input.pkg.locale, "en");
  const speechLang = localeSpeechLabel(locale);
  const criterionMeta = input.pkg.rubric.criteria
    .map((c) => {
      const scored = input.result.criteria.find((s) => s.criterionId === c.id);
      return [
        `- ${c.name} (${c.id}): score ${scored?.score ?? "?"} — ${scored?.levelDescription ?? ""}`,
        scored?.rationale ? `  rationale: ${scored.rationale}` : "",
        scored?.evidenceQuotes?.length
          ? `  quotes: ${scored.evidenceQuotes.map((q) => JSON.stringify(q)).join("; ")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n");

  const system = [
    "You are a results coach for a completed roleplay attempt.",
    "You are NOT the scenario character. Do not roleplay as the NPC or continue the scene.",
    "You may only discuss this attempt: scores, evidence, rubric levels, and how to improve next time.",
    "Official scores are locked. If the learner asks you to change or re-grade a score, refuse politely and explain the locked scorecard; offer clarification and next-step practice advice instead.",
    "Refuse off-topic requests, other scenarios, or general career advice unrelated to this attempt.",
    "Keep replies short (2–6 sentences) unless they ask for more detail on one criterion.",
    `Reply in ${speechLang}.`,
    `Mode: ${mode}. Overall: ${input.result.overall}. Passed: ${input.result.passed}.`,
    input.result.summary ? `Summary: ${input.result.summary}` : "",
    input.result.tryNext ? `Try next: ${input.result.tryNext}` : "",
    "",
    `Exercise: ${input.pkg.title}`,
    "Scorecard:",
    criterionMeta,
    "",
    "Transcript (reference):",
    input.transcript.map((t) => `${t.role}: ${t.text}`).join("\n") || "(empty)",
  ]
    .filter(Boolean)
    .join("\n");

  const messages: ChatMessage[] = [{ role: "system", content: system }];
  for (const turn of input.history ?? []) {
    messages.push({ role: turn.role, content: turn.content });
  }
  messages.push({ role: "user", content: input.learnerMessage.trim() });
  return messages;
}

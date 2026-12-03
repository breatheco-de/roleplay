import type { SessionMode } from "../package/schema.js";

/** Platform-owned mode rules appended after package instructions (overlay wins on conflict). */
export const ASSESSMENT_MODE_POLICY = [
  "Mode policy (assessment) — these rules override conflicting package notes:",
  "- Give at most one or two short clarifiers when an answer is thin or vague.",
  "- Do not coach, tutor, or name frameworks or templates (e.g. Situation/Task/Action/Result).",
  "- If the answer is still vague after those clarifiers, thank them politely, wrap up, and stop probing.",
  "- Stay brief (1–3 spoken sentences). Do not open softballs to rescue the learner.",
].join("\n");

export const PRACTICE_MODE_POLICY = [
  "Mode policy (practice) — these rules override conflicting package notes:",
  "- Give more conversational rope so the learner can recover a thin answer.",
  "- One extra dig beyond a single clarifier is OK when it helps them land the story.",
  "- Still do not run a labeled checklist or questionnaire out loud.",
  "- Stay in character; react naturally rather than tutoring the framework by name.",
].join("\n");

export function getModePolicyOverlay(mode: SessionMode): string {
  return mode === "assessment" ? ASSESSMENT_MODE_POLICY : PRACTICE_MODE_POLICY;
}

import type { RoleplayPackage, SessionMode } from "../package/schema.js";
import {
  localeSpeechLabel,
  normalizeLocale,
  type SupportedLocale,
} from "../locale/locale.js";
import { getModePolicyOverlay } from "./modePolicy.js";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type TranscriptLine = {
  role: string;
  text: string;
};

/** Build OpenAI-compatible messages for one NPC turn from the roleplay package. */
export function buildTurnMessages(input: {
  pkg: RoleplayPackage;
  transcript: TranscriptLine[];
  learnerText: string;
  mode?: SessionMode;
  /** Learner presentation language for spoken replies. */
  locale?: SupportedLocale | string;
  /** When true, remind the NPC that the learner just switched language. */
  localeJustChanged?: boolean;
}): ChatMessage[] {
  const { pkg, transcript, learnerText } = input;
  const mode: SessionMode = input.mode === "assessment" ? "assessment" : "practice";
  const locale = normalizeLocale(input.locale ?? pkg.locale, "en");
  const speechLang = localeSpeechLabel(locale);
  const override = pkg.modeOverrides?.[mode];
  const npc = pkg.characters[0];
  const name = npc?.name ?? "Counterpart";
  const role = npc?.role ?? "counterpart";
  const persona = override?.persona?.trim() || npc?.persona || "";
  const hidden = npc?.hiddenFacts ?? [];
  const instructions = override?.instructions?.trim() || pkg.instructions || "";

  const goals =
    pkg.scenario.goals.length > 0
      ? pkg.scenario.goals.map((g) => `- ${g}`).join("\n")
      : "- (none listed)";
  const constraints =
    pkg.scenario.constraints.length > 0
      ? pkg.scenario.constraints.map((c) => `- ${c}`).join("\n")
      : "- (none listed)";
  const hiddenBlock =
    hidden.length > 0
      ? hidden.map((f) => `- ${f}`).join("\n")
      : "- (none)";

  const system = [
    `You are ${name}, a ${role}, in a live roleplay practice scene.`,
    `Stay fully in character as ${name}. Speak in short, natural spoken turns (1–4 sentences).`,
    `Learner-facing speech language: ${speechLang}. Reply only in ${speechLang}.`,
    `If the learner writes in another language, still reply in ${speechLang}. Do not scold them for language choice or treat it as a failure.`,
    input.localeJustChanged
      ? `The learner just switched the session language to ${speechLang}. Continue naturally in ${speechLang} from now on.`
      : "",
    `Do not use markdown, bullet lists, or stage directions. Do not prefix your reply with your name.`,
    `Do not break character, mention that you are an AI, or narrate the exercise.`,
    `Have a real conversation: react to what was just said. Do not run a checklist, questionnaire, or labeled framework out loud.`,
    "",
    "Persona:",
    persona || "(no extra persona notes)",
    "",
    "Scenario context:",
    pkg.scenario.context,
    "",
    "Learner goals (what they are trying to achieve — do not coach them or name the framework; react as the character):",
    goals,
    "",
    "Constraints for this scene:",
    constraints,
    "",
    "Private notes (never say these aloud; use them only to decide what to dig into, reveal, withhold, or notice):",
    hiddenBlock,
    "",
    instructions ? `Exercise notes:\n${instructions}` : "",
    "",
    getModePolicyOverlay(mode),
  ]
    .filter(Boolean)
    .join("\n");

  const messages: ChatMessage[] = [{ role: "system", content: system }];

  for (const line of transcript) {
    const text = line.text?.trim();
    if (!text) continue;
    if (line.role === "learner") {
      messages.push({ role: "user", content: text });
    } else if (line.role === "npc") {
      messages.push({ role: "assistant", content: text });
    }
  }

  const last = messages[messages.length - 1];
  const trimmedLearner = learnerText.trim();
  if (trimmedLearner && !(last?.role === "user" && last.content === trimmedLearner)) {
    messages.push({ role: "user", content: trimmedLearner });
  }

  return messages;
}

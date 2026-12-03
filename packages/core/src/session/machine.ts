import type { SessionPhase, TurnSubstate } from "./events.js";

export type SessionMachineState = {
  phase: SessionPhase;
  turn?: TurnSubstate;
  format?: "chat" | "voice";
  mode: "practice" | "assessment";
};

export type SessionMachineEvent =
  | { type: "PACKAGE_VALIDATED" }
  | { type: "PACKAGE_INVALID" }
  | { type: "FORMAT_MISSING" }
  | { type: "FORMAT_KNOWN"; format: "chat" | "voice" }
  | { type: "FORMAT_SELECTED"; format: "chat" | "voice" }
  | { type: "VOICE_DEVICES_DONE" }
  | { type: "BEGIN_BRIEFING" }
  | { type: "BEGIN_CONVERSATION" }
  | { type: "LEARNER_TURN" }
  | { type: "NPC_TURN" }
  | { type: "END_CONVERSATION" }
  | { type: "RUBRIC_FINAL" }
  | { type: "ACKNOWLEDGE" }
  | { type: "ABORT" }
  | { type: "FATAL" };

export function createInitialMachineState(
  mode: "practice" | "assessment" = "practice",
): SessionMachineState {
  return { phase: "boot", mode };
}

export function transition(
  state: SessionMachineState,
  event: SessionMachineEvent,
): SessionMachineState {
  switch (state.phase) {
    case "boot":
      if (event.type === "PACKAGE_VALIDATED") return { ...state, phase: "ready" };
      if (event.type === "PACKAGE_INVALID" || event.type === "FATAL")
        return { ...state, phase: "ended" };
      break;
    case "ready":
      if (event.type === "FORMAT_MISSING") return { ...state, phase: "format_prompt" };
      if (event.type === "FORMAT_KNOWN")
        return {
          ...state,
          format: event.format,
          phase: event.format === "voice" ? "voice_devices" : "briefing",
        };
      break;
    case "format_prompt":
      if (event.type === "FORMAT_SELECTED")
        return {
          ...state,
          format: event.format,
          phase: event.format === "voice" ? "voice_devices" : "briefing",
        };
      break;
    case "voice_devices":
      if (event.type === "VOICE_DEVICES_DONE" || event.type === "BEGIN_BRIEFING")
        return { ...state, phase: "briefing" };
      // Chat fallback from voice diagnose
      if (event.type === "FORMAT_SELECTED" && event.format === "chat")
        return { ...state, format: "chat", phase: "briefing" };
      break;
    case "briefing":
      if (event.type === "BEGIN_CONVERSATION")
        return { ...state, phase: "in_session", turn: "learner_turn" };
      break;
    case "in_session":
      if (event.type === "LEARNER_TURN") return { ...state, turn: "learner_turn" };
      if (event.type === "NPC_TURN") return { ...state, turn: "npc_turn" };
      if (event.type === "END_CONVERSATION")
        return { ...state, phase: "debrief", turn: undefined };
      if (event.type === "ABORT") return { ...state, phase: "ended", turn: undefined };
      break;
    case "debrief":
      if (event.type === "RUBRIC_FINAL") return { ...state, phase: "scored" };
      if (event.type === "ABORT") return { ...state, phase: "ended" };
      break;
    case "scored":
      if (event.type === "ACKNOWLEDGE") return { ...state, phase: "ended" };
      break;
    case "ended":
      break;
  }
  return state;
}

export function canTransition(
  state: SessionMachineState,
  event: SessionMachineEvent,
): boolean {
  const next = transition(state, event);
  return next !== state;
}

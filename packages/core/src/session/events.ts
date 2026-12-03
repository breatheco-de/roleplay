import type {
  CriterionScore,
  RubricPartialResult,
  RubricResult,
} from "../rubric/types.js";

export type VoiceErrorCode =
  | "MIC_DENIED"
  | "MIC_NOT_FOUND"
  | "MIC_DISCONNECTED"
  | "INSECURE_CONTEXT"
  | "VOICE_SESSION_FAILED"
  | "VOICE_CONNECT_TIMEOUT"
  | "VOICE_NETWORK_BLOCKED"
  | "VOICE_UNSUPPORTED"
  | "PACKAGE_INVALID"
  | "AUTH_REQUIRED"
  | "MODE_UNSUPPORTED"
  | "UNKNOWN";

export type SessionPhase =
  | "boot"
  | "ready"
  | "format_prompt"
  | "voice_devices"
  | "briefing"
  | "in_session"
  | "debrief"
  | "scored"
  | "ended";

export type TurnSubstate = "learner_turn" | "npc_turn";

type Base = {
  at: number;
  sessionId: string;
};

export type RoleplayEvent =
  | (Base & {
      type: "session:init";
      packageId: string;
    })
  | (Base & {
      type: "session:ready";
      packageId: string;
      protocolVersion: 1;
    })
  | (Base & {
      type: "session:start";
      format: "chat" | "voice";
      mode: "practice" | "assessment";
    })
  | (Base & {
      type: "session:format_selected";
      format: "chat" | "voice";
    })
  | (Base & { type: "session:pause" })
  | (Base & { type: "session:resume" })
  | (Base & { type: "session:end"; attemptId: string })
  | (Base & {
      type: "session:auto_ended";
      reason: "time" | "turns";
      attemptId: string;
    })
  | (Base & {
      type: "session:error";
      code: VoiceErrorCode;
      message: string;
      recoverable: boolean;
    })
  | (Base & { type: "turn:learner_started"; turnId: string })
  | (Base & { type: "turn:learner_submitted"; turnId: string; text: string })
  | (Base & { type: "turn:npc_started"; turnId: string })
  | (Base & { type: "turn:npc_token"; turnId: string; delta: string })
  | (Base & { type: "turn:npc_completed"; turnId: string; text: string })
  | (Base & {
      type: "checkpoint:entered";
      checkpointId: string;
    })
  | (Base & {
      type: "checkpoint:completed";
      checkpointId: string;
      evidenceIds: string[];
    })
  | (Base & {
      type: "checkpoint:failed";
      checkpointId: string;
    })
  | (Base & {
      type: "rubric:partial";
      result: RubricPartialResult;
    })
  | (Base & {
      /** Progressive final grading: one criterion score arrived (Jev drip). */
      type: "rubric:criterion";
      criterion: CriterionScore;
    })
  | (Base & {
      type: "rubric:final";
      attemptId: string;
      result: RubricResult;
    })
  | (Base & {
      /** Final grading skipped — not enough progress for a meaningful score. */
      type: "rubric:skipped";
      attemptId: string;
      reason: "insufficient_progress";
    })
  | (Base & { type: "hint:available"; hintId: string; text: string })
  | (Base & { type: "hint:shown"; hintId: string });

export type RoleplayEventType = RoleplayEvent["type"];

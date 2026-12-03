/** Re-export platform mode policies from core (single source of truth). */
export {
  ASSESSMENT_MODE_POLICY,
  PRACTICE_MODE_POLICY,
  getModePolicyOverlay,
} from "@breatheco-de/roleplay-core";

export type SessionMode = "practice" | "assessment";

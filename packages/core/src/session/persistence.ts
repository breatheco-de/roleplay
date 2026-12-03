import type { SessionPhase } from "./events.js";
import type { RubricPartialResult } from "../rubric/types.js";

export type TranscriptMessage = {
  id: string;
  role: "learner" | "npc";
  text: string;
  at: number;
};

export type PersistedSession = {
  sessionId: string;
  attemptId: string;
  packageId: string;
  userId: string;
  mode: "practice" | "assessment";
  format?: "chat" | "voice";
  /** Session locale at the time of this attempt (restored with practice drafts). */
  locale?: "en" | "es";
  phase: SessionPhase;
  transcript: TranscriptMessage[];
  partials: RubricPartialResult[];
  completedCheckpoints: string[];
  /** Checkpoint ids whose on-demand hints were revealed. */
  shownHints?: string[];
  /** Revealed hints the learner collapsed back to the navbar for this exercise. */
  collapsedHints?: string[];
  updatedAt: number;
};

/**
 * Assessment attempts are never restored after refresh.
 * When `currentUserId` is provided, skip drafts that belong to a different user
 * (including anonymous `anon-*` drafts once a real signed-in id is present).
 */
export function shouldRestoreSession(
  snapshot: PersistedSession | null,
  mode: "practice" | "assessment",
  currentUserId?: string | null,
): snapshot is PersistedSession {
  if (!snapshot) return false;
  if (mode === "assessment" || snapshot.mode === "assessment") return false;
  if (snapshot.phase === "ended" || snapshot.phase === "scored") return false;
  if (currentUserId != null && currentUserId !== "") {
    if (!userIdsCompatibleForRestore(snapshot.userId, currentUserId)) return false;
  }
  return true;
}

/** Anonymous drafts must not resume under a real signed-in user (and vice versa / mismatch). */
export function userIdsCompatibleForRestore(
  snapshotUserId: string,
  currentUserId: string,
): boolean {
  if (snapshotUserId === currentUserId) return true;
  const snapAnon = snapshotUserId.startsWith("anon-");
  const currAnon = currentUserId.startsWith("anon-");
  // Both anonymous (different ephemeral ids in same browser): allow resume.
  if (snapAnon && currAnon) return true;
  return false;
}

export function persistenceKey(prefix: string, packageId: string): string {
  return `${prefix}:${packageId}`;
}

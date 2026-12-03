export type ScoringSkipReason = "insufficient_progress";

/** Thrown when final grading is skipped because the attempt has no real progress. */
export class ScoringSkippedError extends Error {
  readonly reason: ScoringSkipReason;

  constructor(reason: ScoringSkipReason = "insufficient_progress") {
    super(`Scoring skipped: ${reason}`);
    this.name = "ScoringSkippedError";
    this.reason = reason;
  }
}

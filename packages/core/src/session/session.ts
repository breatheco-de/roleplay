import type { RoleplayConfig } from "../config/schema.js";
import type { RoleplayPackage } from "../package/schema.js";
import {
  DEFAULT_ASSESSMENT_MAX_LEARNER_TURNS,
  packageSupportsMode,
  validateRoleplayPackage,
} from "../package/schema.js";
import type { ConversationPort } from "../conversation/port.js";
import { MockConversationAdapter } from "../conversation/mock.js";
import type { VoicePort } from "../voice/port.js";
import { NoopVoiceAdapter } from "../voice/noop.js";
import { stubPartialForCheckpoint } from "../rubric/merge.js";
import type { RubricPartialResult, RubricResult } from "../rubric/types.js";
import {
  normalizeLocale,
  type SupportedLocale,
} from "../locale/locale.js";
import { EventBus } from "./bus.js";
import type { RoleplayEvent, VoiceErrorCode } from "./events.js";
import {
  createInitialMachineState,
  transition,
  type SessionMachineState,
} from "./machine.js";
import type { PersistedSession, TranscriptMessage } from "./persistence.js";
import { shouldRestoreSession } from "./persistence.js";
import type { ScoreFinalFn } from "./scorePort.js";
import { ScoringSkippedError } from "./scoringSkipped.js";

export { ScoringSkippedError, type ScoringSkipReason } from "./scoringSkipped.js";

export type SessionEndReason = "time" | "turns" | "manual";

export type SessionControllerOptions = {
  config: RoleplayConfig;
  pkg: RoleplayPackage;
  conversation?: ConversationPort;
  voice?: VoicePort;
  userId?: string;
  sessionId?: string;
  attemptId?: string;
  restore?: PersistedSession | null;
  /** Presentation locale for this attempt (persisted with practice drafts). */
  locale?: SupportedLocale;
  /** Localized opening line for the learner (canonical pkg.opening stays for authors). */
  openingTextOverride?: string;
  /** Localized learner cue after opening. */
  learnerCueOverride?: string;
  now?: () => number;
  idFactory?: () => string;
  /** Progressive final grading (Jev + prose). Required for real scores. */
  scoreFinal?: ScoreFinalFn;
};

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}

export class SessionController {
  readonly bus = new EventBus();
  readonly config: RoleplayConfig;
  readonly pkg: RoleplayPackage;
  readonly sessionId: string;
  readonly attemptId: string;
  readonly userId: string;

  private state: SessionMachineState;
  private conversation: ConversationPort;
  private voice: VoicePort;
  private transcript: TranscriptMessage[] = [];
  private partials: RubricPartialResult[] = [];
  private completedCheckpoints = new Set<string>();
  private shownHints = new Set<string>();
  private collapsedHints = new Set<string>();
  private finalResult: RubricResult | null = null;
  private finalEmitted = false;
  private conversationStartedAt: number | null = null;
  private endReason: SessionEndReason | null = null;
  private autoEnding = false;
  private readonly now: () => number;
  private readonly idFactory: () => string;
  private mockConversation: MockConversationAdapter | null = null;
  private scoreFinal: ScoreFinalFn | null;
  private locale: SupportedLocale;
  private openingTextOverride?: string;
  private learnerCueOverride?: string;

  constructor(options: SessionControllerOptions) {
    this.config = options.config;
    this.pkg = validateRoleplayPackage(options.pkg);
    this.now = options.now ?? (() => Date.now());
    this.idFactory = options.idFactory ?? uuid;
    this.userId =
      options.userId ?? options.config.auth.userId ?? `anon-${this.idFactory()}`;
    this.sessionId = options.sessionId ?? this.idFactory();
    this.attemptId =
      options.attemptId ?? options.config.auth.attemptId ?? this.idFactory();
    this.scoreFinal = options.scoreFinal ?? null;
    this.locale = normalizeLocale(
      options.locale ?? options.config.locale,
      "en",
    );
    this.openingTextOverride = options.openingTextOverride?.trim() || undefined;
    this.learnerCueOverride = options.learnerCueOverride?.trim() || undefined;

    const mode = options.config.session.mode;
    this.state = createInitialMachineState(mode);

    if (options.conversation) {
      this.conversation = options.conversation;
    } else {
      this.mockConversation = new MockConversationAdapter();
      this.conversation = this.mockConversation;
    }
    this.voice = options.voice ?? new NoopVoiceAdapter();

    if (
      shouldRestoreSession(options.restore ?? null, mode, this.userId) &&
      options.restore
    ) {
      this.hydrate(options.restore);
    }
  }

  getLocale(): SupportedLocale {
    return this.locale;
  }

  setLocale(locale: SupportedLocale): void {
    this.locale = normalizeLocale(locale, this.locale);
  }

  /** Inject or replace progressive final grading (e.g. after apiBaseUrl is known). */
  setScoreFinal(fn: ScoreFinalFn | null): void {
    this.scoreFinal = fn;
  }

  get phase() {
    return this.state.phase;
  }

  get format() {
    return this.state.format;
  }

  get machineState(): SessionMachineState {
    return this.state;
  }

  /** Why the conversation ended (auto time/turns or manual End). */
  getSessionEndReason(): SessionEndReason | null {
    return this.endReason;
  }

  getTranscript(): TranscriptMessage[] {
    return [...this.transcript];
  }

  getPartials(): RubricPartialResult[] {
    return [...this.partials];
  }

  getSnapshot(): PersistedSession {
    return {
      sessionId: this.sessionId,
      attemptId: this.attemptId,
      packageId: this.pkg.id,
      userId: this.userId,
      mode: this.state.mode,
      format: this.state.format,
      locale: this.locale,
      phase: this.state.phase,
      transcript: this.getTranscript(),
      partials: this.getPartials(),
      completedCheckpoints: [...this.completedCheckpoints],
      shownHints: [...this.shownHints],
      collapsedHints: [...this.collapsedHints],
      updatedAt: this.now(),
    };
  }

  private emit(
    event: { type: RoleplayEvent["type"] } & Record<string, unknown>,
  ): void {
    this.bus.emit({
      ...event,
      at: this.now(),
      sessionId: this.sessionId,
    } as RoleplayEvent);
  }

  private apply(event: Parameters<typeof transition>[1]) {
    this.state = transition(this.state, event);
  }

  private hydrate(snapshot: PersistedSession) {
    this.transcript = snapshot.transcript;
    this.partials = snapshot.partials;
    this.completedCheckpoints = new Set(snapshot.completedCheckpoints);
    this.shownHints = new Set(snapshot.shownHints ?? []);
    this.collapsedHints = new Set(snapshot.collapsedHints ?? []);
    if (snapshot.locale) {
      this.locale = normalizeLocale(snapshot.locale, this.locale);
    }
    this.state = {
      ...this.state,
      phase: snapshot.phase === "boot" ? "ready" : snapshot.phase,
      format: snapshot.format,
      mode: snapshot.mode,
    };
    if (snapshot.phase === "in_session") {
      this.conversationStartedAt = snapshot.updatedAt;
    }
  }

  async boot(): Promise<void> {
    this.emit({ type: "session:init", packageId: this.pkg.id });

    try {
      validateRoleplayPackage(this.pkg);
    } catch (err) {
      this.apply({ type: "PACKAGE_INVALID" });
      this.emit({
        type: "session:error",
        code: "PACKAGE_INVALID",
        message: err instanceof Error ? err.message : "Invalid roleplay package",
        recoverable: false,
      });
      return;
    }

    if (!packageSupportsMode(this.pkg, this.state.mode)) {
      this.apply({ type: "FATAL" });
      this.emit({
        type: "session:error",
        code: "MODE_UNSUPPORTED",
        message: `This exercise does not support ${this.state.mode} mode`,
        recoverable: false,
      });
      return;
    }

    if (
      this.state.mode === "assessment" &&
      this.config.auth.requireTokenForAssessment &&
      !this.config.auth.token
    ) {
      this.apply({ type: "FATAL" });
      this.emit({
        type: "session:error",
        code: "AUTH_REQUIRED",
        message: "Assessment requires an attempt token",
        recoverable: false,
      });
      return;
    }

    this.apply({ type: "PACKAGE_VALIDATED" });
    this.emit({
      type: "session:ready",
      packageId: this.pkg.id,
      protocolVersion: 1,
    });

    const format = this.config.format ?? this.state.format;
    if (!format) {
      this.apply({ type: "FORMAT_MISSING" });
    } else {
      this.apply({ type: "FORMAT_KNOWN", format });
    }

    // Restored practice sessions skip start(); still need ConversationPort.connect.
    if (this.state.phase === "in_session") {
      await this.ensureConversationConnected();
    }
  }

  selectFormat(format: "chat" | "voice"): void {
    this.apply({ type: "FORMAT_SELECTED", format });
    this.emit({ type: "session:format_selected", format });
  }

  completeVoiceDevices(): void {
    this.apply({ type: "VOICE_DEVICES_DONE" });
  }

  /** Chat fallback from voice diagnose */
  fallbackToChat(): void {
    this.apply({ type: "FORMAT_SELECTED", format: "chat" });
    this.emit({ type: "session:format_selected", format: "chat" });
  }

  reportVoiceError(code: VoiceErrorCode, message: string, recoverable = true): void {
    this.emit({ type: "session:error", code, message, recoverable });
  }

  async start(): Promise<void> {
    if (this.state.phase !== "briefing") {
      if (this.state.phase === "voice_devices") this.completeVoiceDevices();
      if (this.state.phase === "format_prompt") return;
    }
    this.apply({ type: "BEGIN_CONVERSATION" });
    this.conversationStartedAt = this.now();
    const format = this.state.format ?? "chat";
    this.emit({
      type: "session:start",
      format,
      mode: this.state.mode,
    });

    if (this.mockConversation) {
      this.mockConversation.setHandlers({
        onNpcStarted: (turnId) => {
          this.apply({ type: "NPC_TURN" });
          this.emit({ type: "turn:npc_started", turnId });
        },
        onNpcToken: (turnId, delta) => {
          this.emit({ type: "turn:npc_token", turnId, delta });
        },
        onNpcCompleted: async (turnId, text) => {
          this.transcript.push({ id: turnId, role: "npc", text, at: this.now() });
          this.emit({ type: "turn:npc_completed", turnId, text });
          this.apply({ type: "LEARNER_TURN" });
          this.maybeCompleteFirstCheckpoint();
          await this.maybeAutoEndAfterNpc();
        },
        onError: (message) => {
          this.emit({
            type: "session:error",
            code: "UNKNOWN",
            message,
            recoverable: true,
          });
        },
      });
    }

    await this.ensureConversationConnected();
    await this.deliverOpening();
    this.emitAvailableHint();
  }

  private async ensureConversationConnected(): Promise<void> {
    await this.conversation.connect({
      sessionId: this.sessionId,
      attemptId: this.attemptId,
      packageId: this.pkg.id,
    });
    this.syncConversationTranscript();
  }

  private syncConversationTranscript(): void {
    const port = this.conversation as {
      setTranscript?: (messages: Array<{ role: string; text: string }>) => void;
    };
    port.setTranscript?.(
      this.transcript.map((m) => ({
        role: m.role,
        text: m.text,
      })),
    );
  }

  /**
   * NPC (or seeded learner) first beat so the session is not an empty room.
   * Skipped when restoring a transcript that already has messages.
   */
  private async deliverOpening(): Promise<void> {
    if (this.transcript.length > 0) return;
    const opening = this.pkg.opening;
    if (!opening) return;

    const openingText = this.openingTextOverride || opening.text;
    const learnerCue =
      this.learnerCueOverride || opening.learnerCue || opening.text;

    if (opening.speaker === "npc") {
      const turnId = this.idFactory();
      this.apply({ type: "NPC_TURN" });
      this.emit({ type: "turn:npc_started", turnId });
      this.emit({ type: "turn:npc_token", turnId, delta: openingText });
      this.transcript.push({
        id: turnId,
        role: "npc",
        text: openingText,
        at: this.now(),
      });
      this.emit({ type: "turn:npc_completed", turnId, text: openingText });
      this.apply({ type: "LEARNER_TURN" });
      return;
    }

    // speaker === "learner" — show as a system-style cue via hint, learner still types first
    this.emit({
      type: "hint:available",
      hintId: "opening-cue",
      text: learnerCue,
    });
  }

  async submitLearnerText(text: string): Promise<void> {
    if (this.state.phase !== "in_session" || this.autoEnding) return;
    const turnId = this.idFactory();
    this.emit({ type: "turn:learner_started", turnId });
    this.transcript.push({ id: turnId, role: "learner", text, at: this.now() });
    this.emit({ type: "turn:learner_submitted", turnId, text });
    this.apply({ type: "NPC_TURN" });
    await this.conversation.submitLearnerTurn({ turnId, text });
  }

  /** Wire HTTP adapter NPC callbacks into the bus */
  handleNpcStarted(turnId: string): void {
    this.apply({ type: "NPC_TURN" });
    this.emit({ type: "turn:npc_started", turnId });
  }

  handleNpcToken(turnId: string, delta: string): void {
    this.emit({ type: "turn:npc_token", turnId, delta });
  }

  async handleNpcCompleted(turnId: string, text: string): Promise<void> {
    this.transcript.push({ id: turnId, role: "npc", text, at: this.now() });
    this.emit({ type: "turn:npc_completed", turnId, text });
    this.apply({ type: "LEARNER_TURN" });
    this.maybeCompleteFirstCheckpoint();
    await this.maybeAutoEndAfterNpc();
  }

  private learnerTurnCount(): number {
    return this.transcript.filter((m) => m.role === "learner").length;
  }

  /**
   * Enough evidence to bother grading: ≥1 completed checkpoint, or (no
   * checkpoints in the package) ≥1 learner turn.
   */
  hasGradableProgress(): boolean {
    if (this.pkg.checkpoints.length === 0) {
      return this.learnerTurnCount() > 0;
    }
    return this.completedCheckpoints.size > 0;
  }

  private limitReason(): "time" | "turns" | null {
    if (this.state.phase !== "in_session") return null;
    const startedAt = this.conversationStartedAt;
    const timeLimitSec = this.pkg.scenario.timeLimitSec;
    if (
      typeof timeLimitSec === "number" &&
      timeLimitSec > 0 &&
      startedAt !== null &&
      this.now() - startedAt >= timeLimitSec * 1000
    ) {
      return "time";
    }

    if (this.state.mode === "assessment") {
      const maxTurns =
        this.pkg.scenario.maxLearnerTurns ?? DEFAULT_ASSESSMENT_MAX_LEARNER_TURNS;
      if (this.learnerTurnCount() >= maxTurns) return "turns";
    }
    return null;
  }

  /** After NPC finishes (not mid-stream): auto-end on time/turn limits. */
  private async maybeAutoEndAfterNpc(): Promise<void> {
    if (this.autoEnding || this.finalEmitted) return;
    const reason = this.limitReason();
    if (!reason) return;
    this.autoEnding = true;
    this.endReason = reason;
    this.emit({
      type: "session:auto_ended",
      reason,
      attemptId: this.attemptId,
    });
    try {
      await this.endConversation();
    } catch (err) {
      // Skip is a successful outcome for empty attempts; bus already emitted.
      if (err instanceof ScoringSkippedError) return;
      throw err;
    }
  }

  private maybeCompleteFirstCheckpoint(): void {
    const next = this.pkg.checkpoints.find((c) => !this.completedCheckpoints.has(c.id));
    if (!next) return;
    if (this.transcript.filter((m) => m.role === "learner").length < 1) return;
    this.completeCheckpoint(next.id);
  }

  completeCheckpoint(checkpointId: string): void {
    if (this.completedCheckpoints.has(checkpointId)) return;
    this.completedCheckpoints.add(checkpointId);
    this.emit({ type: "checkpoint:entered", checkpointId });
    this.emit({
      type: "checkpoint:completed",
      checkpointId,
      evidenceIds: [`ckpt:${checkpointId}`],
    });
    const partial = stubPartialForCheckpoint(this.pkg.rubric, checkpointId, this.now());
    if (partial.criteria.length) {
      this.partials.push(partial);
      this.emit({ type: "rubric:partial", result: partial });
    }
    this.emitAvailableHint();
  }

  /** Next incomplete checkpoint hint when ui.showHints is on. */
  getAvailableHint(): { hintId: string; text: string } | null {
    if (!this.config.ui.showHints) return null;
    const next = this.pkg.checkpoints.find(
      (c) => !this.completedCheckpoints.has(c.id) && Boolean(c.hint?.trim()),
    );
    if (!next?.hint) return null;
    return { hintId: next.id, text: next.hint };
  }

  isHintRevealed(hintId: string): boolean {
    return this.shownHints.has(hintId);
  }

  isHintCollapsed(hintId: string): boolean {
    return this.collapsedHints.has(hintId);
  }

  getShownHints(): string[] {
    return [...this.shownHints];
  }

  /** Collapse a revealed hint panel back to the navbar for this exercise. */
  collapseHint(hintId: string): void {
    if (!this.shownHints.has(hintId)) return;
    this.collapsedHints.add(hintId);
  }

  /** Reveal an on-demand checkpoint hint. No-op when hints are disabled or already shown. */
  revealHint(hintId?: string): { hintId: string; text: string } | null {
    const available = this.getAvailableHint();
    if (!available) return null;
    const id = hintId ?? available.hintId;
    const checkpoint = this.pkg.checkpoints.find((c) => c.id === id);
    const text = checkpoint?.hint?.trim();
    if (!text) return null;
    this.collapsedHints.delete(id);
    if (this.shownHints.has(id)) return { hintId: id, text };
    this.shownHints.add(id);
    this.emit({ type: "hint:shown", hintId: id });
    return { hintId: id, text };
  }

  private emitAvailableHint(): void {
    const available = this.getAvailableHint();
    if (!available || this.shownHints.has(available.hintId)) return;
    this.emit({
      type: "hint:available",
      hintId: available.hintId,
      text: available.text,
    });
  }

  private stampHints(result: RubricResult): RubricResult {
    const hintsEnabled = this.config.ui.showHints;
    const hintsShown = [...this.shownHints];
    return {
      ...result,
      hintsEnabled,
      hintsUsed: hintsShown.length > 0,
      hintsShown,
    };
  }

  async endConversation(): Promise<RubricResult> {
    if (!this.endReason) this.endReason = "manual";
    if (this.state.phase === "in_session") {
      this.apply({ type: "END_CONVERSATION" });
    }
    return this.finalizeScoring();
  }

  async finalizeScoring(): Promise<RubricResult> {
    if (this.finalEmitted && this.finalResult) return this.finalResult;

    if (!this.hasGradableProgress()) {
      this.emit({
        type: "rubric:skipped",
        attemptId: this.attemptId,
        reason: "insufficient_progress",
      });
      // Land in ended so practice drafts are not restorable.
      if (this.state.phase === "in_session") {
        this.apply({ type: "END_CONVERSATION" });
      }
      if (this.state.phase === "debrief") {
        this.apply({ type: "ABORT" });
      }
      throw new ScoringSkippedError("insufficient_progress");
    }

    if (!this.scoreFinal) {
      throw new Error(
        "Scoring unavailable: no scoreFinal handler (configure apiBaseUrl / grading).",
      );
    }

    const graded = await this.scoreFinal(
      {
        pkg: this.pkg,
        transcript: this.getTranscript(),
        mode: this.state.mode,
        hintsShown: [...this.shownHints],
        attemptId: this.attemptId,
        locale: this.locale,
      },
      {
        onCriterion: (criterion) => {
          this.emit({ type: "rubric:criterion", criterion });
        },
      },
    );

    const result = this.stampHints(graded);
    this.finalResult = result;
    this.apply({ type: "RUBRIC_FINAL" });
    this.emit({ type: "rubric:final", attemptId: this.attemptId, result });
    this.finalEmitted = true;
    return result;
  }

  /** Retry final grading only without replaying conversation */
  async retryFinalScoring(): Promise<RubricResult> {
    this.finalEmitted = false;
    this.finalResult = null;
    if (this.state.phase === "ended" || this.state.phase === "scored") {
      this.state = { ...this.state, phase: "debrief" };
    }
    return this.finalizeScoring();
  }

  acknowledge(): void {
    this.apply({ type: "ACKNOWLEDGE" });
    this.emit({ type: "session:end", attemptId: this.attemptId });
    this.conversation.disconnect();
    void this.voice.disconnect();
  }

  abort(): void {
    this.apply({ type: "ABORT" });
    this.emit({ type: "session:end", attemptId: this.attemptId });
    this.conversation.disconnect();
    void this.voice.disconnect();
  }

  getVoicePort(): VoicePort {
    return this.voice;
  }
}

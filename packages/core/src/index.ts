export {
  RoleplayConfigSchema,
  defineConfig,
  defaultRoleplayConfig,
  mergeRoleplayConfig,
  applySessionModeLocks,
  type RoleplayConfig,
  type RoleplayConfigInput,
} from "./config/schema.js";

export {
  SUPPORTED_LOCALES,
  matchSupportedLocale,
  normalizeLocale,
  detectBrowserLocale,
  localeDisplayName,
  localeSpeechLabel,
  localeStorageKey,
  resolveSessionLocale,
  type SupportedLocale,
  type DetectBrowserLocaleInput,
  type ResolveSessionLocaleInput,
} from "./locale/locale.js";

export {
  RoleplayPackageSchema,
  CharacterSchema,
  ScenarioSchema,
  OpeningSchema,
  SessionModeSchema,
  ModeOverridesSchema,
  validateRoleplayPackage,
  packageSupportsMode,
  DEFAULT_ASSESSMENT_MAX_LEARNER_TURNS,
  type RoleplayPackage,
  type Character,
  type Opening,
  type SessionMode,
  type ModeOverrides,
} from "./package/schema.js";

export {
  PACKAGE_TEMPLATE_TOKENS,
  PACKAGE_TEMPLATE_TOKEN_RE,
  interpolatePackage,
  interpolateTemplateString,
  cleanupEmptyVocative,
  isRealLearnerName,
  findUnknownTemplateTokens,
  findUnknownTemplateTokensInPackage,
  type PackageTemplateToken,
  type InterpolatePackageVars,
  type FindUnknownTemplateTokensResult,
} from "./package/interpolatePackage.js";

export {
  RoleplayFenceAttrsSchema,
  parseRoleplayFenceAttrs,
  type RoleplayFenceAttrs,
} from "./package/fence.js";

export {
  MethodologyTemplateSchema,
  applyMethodologyTemplate,
  type MethodologyTemplate,
  type ApplyMethodologyOptions,
} from "./methodology/schema.js";

export {
  RubricSchema,
  RubricCriterionSchema,
  RubricResultSchema,
  RubricPartialResultSchema,
  CriterionScoreSchema,
  type Rubric,
  type RubricCriterion,
  type RubricResult,
  type RubricPartialResult,
  type CriterionScore,
} from "./rubric/types.js";

export {
  mergeRubricPartials,
  stubPartialForCheckpoint,
  mapJevScoreToLevel,
  assertCompleteFinalScores,
} from "./rubric/merge.js";

export {
  buildJevScoreQuestion,
  buildJevQuestionsForRubric,
  buildJevState,
  criterionScoreFromJev,
  JEV_CROSS_LANGUAGE_OVERLAY,
  type JevScoreQuestion,
  type JevStatePayload,
} from "./rubric/jevMap.js";

export { CheckpointSchema, type Checkpoint } from "./checkpoints/types.js";

export { EventBus, type EventHandler } from "./session/bus.js";
export type {
  RoleplayEvent,
  RoleplayEventType,
  SessionPhase,
  TurnSubstate,
  VoiceErrorCode,
} from "./session/events.js";

export {
  createInitialMachineState,
  transition,
  canTransition,
  type SessionMachineState,
  type SessionMachineEvent,
} from "./session/machine.js";

export {
  SessionController,
  ScoringSkippedError,
  type SessionControllerOptions,
  type SessionEndReason,
  type ScoringSkipReason,
} from "./session/session.js";

export type {
  ScoreFinalFn,
  ScoreFinalInput,
  ScoreFinalProgress,
} from "./session/scorePort.js";

export {
  shouldRestoreSession,
  userIdsCompatibleForRestore,
  persistenceKey,
  type PersistedSession,
  type TranscriptMessage,
} from "./session/persistence.js";

export type {
  ConversationPort,
  ConversationHandlers,
  SessionRef,
} from "./conversation/port.js";
export { MockConversationAdapter } from "./conversation/mock.js";

export type {
  VoicePort,
  VoiceConnectContext,
  MediaDeviceInfoLike,
  MediaStreamLike,
} from "./voice/port.js";
export { FakeVoiceAdapter } from "./voice/fake.js";
export { NoopVoiceAdapter } from "./voice/noop.js";

export type { SpeechToTextPort, TextToSpeechPort } from "./speech/port.js";
export { MockSpeechToText, MockTextToSpeech } from "./speech/port.js";

export {
  ASSESSMENT_MODE_POLICY,
  PRACTICE_MODE_POLICY,
  getModePolicyOverlay,
} from "./prompt/modePolicy.js";
export {
  buildTurnMessages,
  type ChatMessage,
  type TranscriptLine,
} from "./prompt/turnPrompt.js";
export {
  buildScoreProseMessages,
  type ScoreProseLockedCriterion,
} from "./prompt/scoreProsePrompt.js";
export {
  buildDebriefMessages,
  type DebriefChatTurn,
} from "./prompt/debriefPrompt.js";

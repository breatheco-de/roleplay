import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  SessionController,
  ScoringSkippedError,
  applySessionModeLocks,
  defineConfig,
  detectBrowserLocale,
  isRealLearnerName,
  mergeRoleplayConfig,
  normalizeLocale,
  resolveSessionLocale,
  validateRoleplayPackage,
  type ConversationPort,
  type RoleplayConfig,
  type RoleplayConfigInput,
  type CriterionScore,
  type RoleplayEvent,
  type RoleplayPackage,
  type RubricResult,
  type SessionEndReason,
  type SpeechToTextPort,
  type SupportedLocale,
  type TextToSpeechPort,
  type VoicePort,
} from "@breatheco-de/roleplay-core";
import { HttpStreamingConversationAdapter } from "./conversation/httpStreaming.js";
import { createHttpScoreFinal } from "./scoring/httpScoreFinal.js";
import {
  createCallbackAdapter,
  createPostMessageAdapter,
  type CallbackHostHandlers,
} from "./host/HostAdapter.js";
import { LocaleProvider } from "./i18n/LocaleContext.js";
import {
  displayFromSessionPackage,
  localizePackageForDisplay,
} from "./i18n/localizePackage.js";
import { personalizePackageForSession } from "./i18n/personalizePackage.js";
import { loadSettingsLocale, saveSettingsLocale } from "./i18n/localeStore.js";
import { t } from "./i18n/t.js";
import { clearSession, loadSession, saveSession } from "./persistence/localStorage.js";
import {
  forceTakeOverTabLock,
  getOrCreateTabOwnerId,
  releaseTabLock,
  tryAcquireTabLock,
} from "./persistence/tabGuard.js";
import { fetchBreathecodeUserProfile } from "./auth/fetchUserProfile.js";
import { resolveLearnerDisplayName } from "./auth/resolveLearnerDisplayName.js";
import { createVoicePort } from "./voice/createVoicePort.js";
import { BrowserVoiceAdapter } from "./voice/browser/BrowserVoiceAdapter.js";
import {
  diagnoseVoiceError,
  ensureAudioInputsAvailable,
  type VoiceDiagnosis,
} from "./voice/diagnose.js";
import { runVoiceSession } from "./voice/runVoiceSession.js";
import { HttpSpeechToText } from "./speech/httpStt.js";
import { HttpTextToSpeech } from "./speech/httpTts.js";
import { ChatScene } from "./ui/ChatScene.js";
import { CallSettings } from "./ui/CallSettings.js";
import { DiagnosePanel } from "./ui/DiagnosePanel.js";
import { ExerciseReminder } from "./ui/ExerciseReminder.js";
import { HintPanel } from "./ui/HintPanel.js";
import { RpIcon, icons } from "./ui/icons.js";
import { getSessionModeCopy } from "./ui/modeCopy.js";
import { ResultsScene } from "./ui/ResultsScene.js";
import { SessionModeSwitch } from "./ui/SessionModeSwitch.js";
import { VoiceCallScene, type OrbState } from "./ui/VoiceCallScene.js";
import {
  fetchVendorStatus,
  loadByokVendors,
  speechReadyWithByok,
} from "./vendors/byokStore.js";
import type { MediaDeviceInfoLike } from "@breatheco-de/roleplay-core";

export type RoleplayPlayerProps = CallbackHostHandlers & {
  config?: RoleplayConfig | RoleplayConfigInput;
  package: RoleplayPackage | { packageId: string };
  format?: "chat" | "voice";
  apiBaseUrl?: string;
  mode?: "practice" | "assessment";
  storage?: "local" | "memory";
  userId?: string;
  sessionId?: string;
  /** BreatheCode login / attempt token (also accepted via embed `?token=`). */
  token?: string;
  /** Optional learner display name; otherwise resolved from the BreatheCode token. */
  displayName?: string;
  conversation?: ConversationPort;
  voice?: VoicePort;
  speechToText?: SpeechToTextPort;
  textToSpeech?: TextToSpeechPort;
  hostMode?: "callback" | "postMessage";
  packagesById?: Record<string, RoleplayPackage>;
  /** When provided, shows “Change exercise” on the reminder strip. */
  onChangeExercise?: () => void;
  /** Embed / host URL sync when the learner changes language (unlocked only). */
  onLocaleChange?: (locale: SupportedLocale) => void;
  /** Embed / host URL sync when the learner picks chat or voice. */
  onFormatChange?: (format: "chat" | "voice") => void;
  /** Embed / host URL sync when the learner switches practice/assessment (unlocked only). */
  onModeChange?: (mode: "practice" | "assessment") => void;
};

function setPortLanguage(
  port: SpeechToTextPort | TextToSpeechPort | null | undefined,
  locale: SupportedLocale,
): void {
  if (
    port &&
    typeof port === "object" &&
    "setLanguage" in port &&
    typeof (port as { setLanguage?: unknown }).setLanguage === "function"
  ) {
    (port as { setLanguage: (language: SupportedLocale) => void }).setLanguage(locale);
  }
}

type Gate =
  | "boot"
  | "tab"
  | "format"
  | "devices"
  | "diagnose"
  | "briefing"
  | "live"
  | "scoring"
  | "results"
  | "done"
  | "fatal";

function isLocalHostTesting(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

export function RoleplayPlayer(props: RoleplayPlayerProps) {
  const resolvedPackage = useMemo(() => {
    try {
      if ("packageId" in props.package && !("scenario" in props.package)) {
        const found = props.packagesById?.[props.package.packageId];
        if (!found) throw new Error(`Unknown packageId: ${props.package.packageId}`);
        return validateRoleplayPackage(found);
      }
      return validateRoleplayPackage(props.package);
    } catch (err) {
      return err as Error;
    }
  }, [props.package, props.packagesById]);

  /** Learner override when host did not lock mode via config / querystring. */
  const [learnerMode, setLearnerMode] = useState<"practice" | "assessment" | null>(null);
  /** Keeps chat/voice across mode restarts when the host did not pin format. */
  const [learnerFormat, setLearnerFormat] = useState<"chat" | "voice" | null>(null);

  const config = useMemo(() => {
    const merged = mergeRoleplayConfig(
      defineConfig({}),
      props.config,
      {
        format: props.format,
        apiBaseUrl: props.apiBaseUrl,
        storage: props.storage,
        session: props.mode ? { mode: props.mode } : undefined,
        auth: {
          token: props.token,
          userId: props.userId,
        },
      },
    );
    const activeMode = merged.session.modeLocked
      ? merged.session.mode
      : (learnerMode ?? merged.session.mode);
    const activeFormat = learnerFormat ?? merged.format;
    return applySessionModeLocks(
      mergeRoleplayConfig(merged, {
        format: activeFormat,
        session: { mode: activeMode },
      }),
      {
        isLocalHostTesting: isLocalHostTesting(),
      },
    );
  }, [
    props.config,
    props.format,
    props.apiBaseUrl,
    props.storage,
    props.mode,
    props.token,
    props.userId,
    learnerMode,
    learnerFormat,
  ]);

  const modeLocked = config.session.modeLocked;

  const rememberFormat = useCallback(
    (format: "chat" | "voice") => {
      setLearnerFormat(format);
      props.onFormatChange?.(format);
    },
    [props.onFormatChange],
  );

  const [settingsLocale, setSettingsLocale] = useState<SupportedLocale | null>(() =>
    loadSettingsLocale(config.session.persistKeyPrefix),
  );
  const [attemptLocale, setAttemptLocale] = useState<SupportedLocale | null>(null);
  const browserLocale = useMemo(() => detectBrowserLocale(), []);
  const localeJustChangedRef = useRef(false);
  const conversationRef = useRef<ConversationPort | null>(null);
  const sttRef = useRef<SpeechToTextPort | null>(null);
  const ttsRef = useRef<TextToSpeechPort | null>(null);

  useEffect(() => {
    setSettingsLocale(loadSettingsLocale(config.session.persistKeyPrefix));
  }, [config.session.persistKeyPrefix]);

  const sessionLocale = resolveSessionLocale({
    localeLocked: config.localeLocked,
    configLocale: config.locale,
    settingsOverride: settingsLocale,
    attemptLocale,
    browserLocale,
  });

  const handleModeChange = modeLocked
    ? undefined
    : (next: "practice" | "assessment") => {
        if (next === config.session.mode) return;
        if (!(resolvedPackage instanceof Error) && config.storage === "local") {
          clearSession(config.session.persistKeyPrefix, resolvedPackage.id);
        }
        setAttemptLocale(null);
        setLearnerMode(next);
        props.onModeChange?.(next);
      };

  const [gate, setGate] = useState<Gate>("boot");
  const [fatal, setFatal] = useState<string | null>(null);
  const [controller, setController] = useState<SessionController | null>(null);
  const [messages, setMessages] = useState<ReturnType<SessionController["getTranscript"]>>([]);
  const [busy, setBusy] = useState(false);
  const [agentLine, setAgentLine] = useState("");
  const [userLine, setUserLine] = useState("");
  const [orbState, setOrbState] = useState<OrbState>("idle");
  const [micLevel, setMicLevel] = useState(0);
  const [agentLevel, setAgentLevel] = useState(0);
  const [muted, setMuted] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(config.ui.captionsDefault);
  const [inputs, setInputs] = useState<MediaDeviceInfoLike[]>([]);
  const [outputs, setOutputs] = useState<MediaDeviceInfoLike[]>([]);
  const [inputId, setInputId] = useState<string>();
  const [outputId, setOutputId] = useState<string>();
  const [diagnosis, setDiagnosis] = useState<VoiceDiagnosis | null>(null);
  const [result, setResult] = useState<RubricResult | null>(null);
  const [dripCriteria, setDripCriteria] = useState<CriterionScore[]>([]);
  const [endReason, setEndReason] = useState<SessionEndReason | null>(null);
  const [gradingFailed, setGradingFailed] = useState(false);
  const [gradingSkipped, setGradingSkipped] = useState(false);
  const [tabBlocked, setTabBlocked] = useState(false);
  const [completedCheckpoints, setCompletedCheckpoints] = useState<string[]>([]);
  const [learnerCue, setLearnerCue] = useState<string | undefined>();
  const [availableHint, setAvailableHint] = useState<{
    hintId: string;
    text: string;
  } | null>(null);
  const [hintRevealed, setHintRevealed] = useState(false);
  const [hintCollapsed, setHintCollapsed] = useState(false);
  const hintOpen = hintRevealed && !hintCollapsed;
  const [learnerName, setLearnerName] = useState(props.displayName?.trim() || "You");
  const [learnerAvatarUrl, setLearnerAvatarUrl] = useState<string | undefined>();
  const [audioHint, setAudioHint] = useState<string | null>(null);
  const ownerIdRef = useRef<string | null>(null);
  if (ownerIdRef.current === null && !(resolvedPackage instanceof Error)) {
    ownerIdRef.current = getOrCreateTabOwnerId(resolvedPackage.id);
  }
  const ownerId = ownerIdRef.current ?? "";
  const userLineTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mutedRef = useRef(false);
  const controllerRef = useRef<SessionController | null>(null);
  controllerRef.current = controller;

  const [resolvedUserId, setResolvedUserId] = useState<string | undefined>(
    () => props.userId ?? config.auth.userId,
  );

  useEffect(() => {
    setResolvedUserId(props.userId ?? config.auth.userId);
  }, [props.userId, config.auth.userId]);

  useEffect(() => {
    const fromProp = props.displayName?.trim();
    if (fromProp) setLearnerName(fromProp);
    const token = config.auth.token;
    const bcUrl = config.auth.breathecodeApiUrl;
    if (!token || !bcUrl) return;
    let cancelled = false;
    void fetchBreathecodeUserProfile(bcUrl, token).then((profile) => {
      if (cancelled || !profile) return;
      if (!fromProp && profile.displayName) setLearnerName(profile.displayName);
      if (profile.avatarUrl) setLearnerAvatarUrl(profile.avatarUrl);
      if (!(props.userId ?? config.auth.userId)) {
        setResolvedUserId(String(profile.id));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [
    props.displayName,
    props.userId,
    config.auth.token,
    config.auth.userId,
    config.auth.breathecodeApiUrl,
  ]);

  const host = useMemo(() => {
    if (props.hostMode === "postMessage") {
      return createPostMessageAdapter({
        targetOrigin: config.host.postMessage.targetOrigin,
        emitTokensToHost: config.events.emitTokensToHost,
      });
    }
    return createCallbackAdapter(props);
  }, [props, config]);

  const packageId = resolvedPackage instanceof Error ? null : resolvedPackage.id;

  useEffect(() => {
    if (resolvedPackage instanceof Error) {
      setFatal(resolvedPackage.message);
      setGate("fatal");
      host.publish({
        type: "session:error",
        at: Date.now(),
        sessionId: "none",
        code: "PACKAGE_INVALID",
        message: resolvedPackage.message,
        recoverable: false,
      });
      return;
    }

    setGate("boot");
    setFatal(null);
    setController(null);
    setMessages([]);
    setBusy(false);
    setAgentLine("");
    setUserLine("");
    setOrbState("idle");
    setMicLevel(0);
    setAgentLevel(0);
    setMuted(false);
    setSettingsOpen(false);
    setDiagnosis(null);
    setResult(null);
    setDripCriteria([]);
    setEndReason(null);
    setGradingFailed(false);
    setCompletedCheckpoints([]);
    setLearnerCue(undefined);
    setAvailableHint(null);
    setHintRevealed(false);
    setHintCollapsed(false);

    const lock = tryAcquireTabLock(resolvedPackage.id, ownerId);
    if (lock.status === "blocked") {
      setTabBlocked(true);
      setGate("tab");
      return;
    }

    let cancelled = false;
    let unsub: (() => void) | undefined;

    void (async () => {
      const sessionUserId = props.userId ?? config.auth.userId ?? resolvedUserId;
      const restore =
        config.storage === "local"
          ? loadSession(
              config.session.persistKeyPrefix,
              resolvedPackage.id,
              config.session.mode,
              sessionUserId,
            )
          : null;

      const restoreLocale =
        restore?.locale != null && String(restore.locale).trim()
          ? normalizeLocale(restore.locale)
          : null;
      if (restoreLocale) setAttemptLocale(restoreLocale);
      else setAttemptLocale(null);

      const bootLocale = resolveSessionLocale({
        localeLocked: config.localeLocked,
        configLocale: config.locale,
        settingsOverride: settingsLocale,
        attemptLocale: restoreLocale,
        browserLocale,
      });
      const youLabel = t(bootLocale, "common.you");
      const learnerDisplayName = await resolveLearnerDisplayName({
        displayNameProp: props.displayName,
        token: config.auth.token,
        breathecodeApiUrl: config.auth.breathecodeApiUrl,
        fallback: youLabel,
      });
      if (cancelled) return;

      if (isRealLearnerName(learnerDisplayName, [youLabel, "You", "Tú"])) {
        setLearnerName(learnerDisplayName);
      }

      const display = localizePackageForDisplay(resolvedPackage, bootLocale);
      const personalizedPkg = personalizePackageForSession(
        resolvedPackage,
        display,
        {
          learnerName: learnerDisplayName,
          genericLearnerNames: [youLabel, "You", "Tú"],
        },
      );
      const openingText = personalizedPkg.opening?.text;
      const personalizedLearnerCue = personalizedPkg.opening?.learnerCue;

      let conversation = props.conversation;
      if (
        !conversation &&
        config.conversation.transport === "httpStreaming" &&
        config.apiBaseUrl
      ) {
        conversation = new HttpStreamingConversationAdapter(
          config.apiBaseUrl,
          personalizedPkg,
          config.auth.token,
          config.session.mode,
          () => loadByokVendors(),
        );
      }
      if (cancelled) return;
      conversationRef.current = conversation ?? null;

      const voice = props.voice ?? createVoicePort(config);
      const scoreFinal =
        config.apiBaseUrl
          ? createHttpScoreFinal({
              apiBaseUrl: config.apiBaseUrl,
              getVendors: () => loadByokVendors(),
            })
          : undefined;
      const ctrl = new SessionController({
        config,
        pkg: personalizedPkg,
        conversation,
        voice,
        userId: sessionUserId,
        sessionId: props.sessionId,
        attemptId: config.auth.attemptId,
        restore,
        scoreFinal,
        locale: bootLocale,
        openingTextOverride: openingText,
        learnerCueOverride: personalizedLearnerCue,
      });

      if (conversation instanceof HttpStreamingConversationAdapter) {
        conversation.setLocale(bootLocale);
        conversation.setHandlers({
          onNpcStarted: (turnId) => {
            setBusy(true);
            setOrbState("thinking");
            setAgentLine("");
            ctrl.handleNpcStarted(turnId);
          },
          onNpcToken: (turnId, delta) => {
            setAgentLine((prev) => prev + delta);
            setOrbState("speaking");
            ctrl.handleNpcToken(turnId, delta);
          },
          onNpcCompleted: (turnId, text) => {
            setBusy(false);
            setOrbState("listening");
            setAgentLine(text);
            void ctrl.handleNpcCompleted(turnId, text).then(() => {
              setMessages(ctrl.getTranscript());
              const phase = ctrl.phase;
              if (
                config.storage === "local" &&
                phase !== "ended" &&
                phase !== "scored"
              ) {
                saveSession(config.session.persistKeyPrefix, ctrl.getSnapshot());
              }
            });
          },
          onError: (message) => {
            setBusy(false);
            ctrl.reportVoiceError("UNKNOWN", message, true);
          },
        });
      }

      unsub = ctrl.bus.onAny((event: RoleplayEvent) => {
        host.publish(event);
        if (
          event.type === "session:error" &&
          (event.code === "PACKAGE_INVALID" ||
            event.code === "AUTH_REQUIRED" ||
            event.code === "MODE_UNSUPPORTED")
        ) {
          setFatal(event.message);
          setGate("fatal");
        }
        if (event.type === "session:auto_ended") {
          setEndReason(event.reason);
        }
        if (event.type === "rubric:criterion") {
          setDripCriteria((prev) => {
            const next = prev.filter(
              (c) => c.criterionId !== event.criterion.criterionId,
            );
            next.push(event.criterion);
            return next;
          });
          setGate((g) => (g === "live" || g === "scoring" ? "scoring" : g));
        }
        if (event.type === "rubric:final") {
          setResult(event.result);
          setDripCriteria(event.result.criteria);
          setEndReason(ctrl.getSessionEndReason());
          setGradingFailed(false);
          setGradingSkipped(false);
          setGate("results");
          void ctrl.getVoicePort().disconnect();
        }
        if (event.type === "rubric:skipped") {
          setResult(null);
          setDripCriteria([]);
          setEndReason(ctrl.getSessionEndReason());
          setGradingFailed(false);
          setGradingSkipped(true);
          if (config.storage === "local") {
            clearSession(config.session.persistKeyPrefix, ctrl.pkg.id);
          }
          setGate("results");
          void ctrl.getVoicePort().disconnect();
        }
        if (event.type === "checkpoint:completed") {
          setCompletedCheckpoints((prev) =>
            prev.includes(event.checkpointId)
              ? prev
              : [...prev, event.checkpointId],
          );
          const nextHint = ctrl.getAvailableHint();
          setAvailableHint(nextHint);
          setHintRevealed(nextHint ? ctrl.isHintRevealed(nextHint.hintId) : false);
          setHintCollapsed(
            nextHint ? ctrl.isHintCollapsed(nextHint.hintId) : false,
          );
        }
        if (event.type === "hint:available" && event.hintId !== "opening-cue") {
          setAvailableHint({ hintId: event.hintId, text: event.text });
          setHintRevealed(ctrl.isHintRevealed(event.hintId));
          setHintCollapsed(ctrl.isHintCollapsed(event.hintId));
        }
        if (event.type === "hint:shown") {
          setHintRevealed(true);
          setHintCollapsed(false);
        }
        if (event.type === "turn:npc_completed") {
          setAgentLine(event.text);
          setMessages(ctrl.getTranscript());
        }
        if (config.storage === "local" && event.type !== "turn:npc_token") {
          saveSession(config.session.persistKeyPrefix, ctrl.getSnapshot());
        }
      });

      if (cancelled) {
        unsub();
        return;
      }

      setController(ctrl);
      void ctrl.boot().then(() => {
        if (cancelled) return;
        const knownFormat = ctrl.format;
        if (knownFormat === "chat" || knownFormat === "voice") {
          setLearnerFormat(knownFormat);
        }
        if (ctrl.phase === "format_prompt") setGate("format");
        else if (ctrl.phase === "voice_devices") {
          setGate("devices");
          queueMicrotask(() => {
            void startVoicePathFor(ctrl);
          });
        } else if (ctrl.phase === "briefing") setGate("briefing");
        else if (ctrl.phase === "in_session") {
          setMessages(ctrl.getTranscript());
          setCompletedCheckpoints(ctrl.getSnapshot().completedCheckpoints);
          setLearnerCue(personalizedLearnerCue);
          const nextHint = ctrl.getAvailableHint();
          setAvailableHint(nextHint);
          setHintRevealed(nextHint ? ctrl.isHintRevealed(nextHint.hintId) : false);
          setHintCollapsed(
            nextHint ? ctrl.isHintCollapsed(nextHint.hintId) : false,
          );
          setGate("live");
          queueMicrotask(() => {
            void assertMicsAvailable(ctrl);
          });
        } else if (ctrl.phase === "ended") setGate("fatal");
      });
    })();

    return () => {
      cancelled = true;
      unsub?.();
      conversationRef.current = null;
      releaseTabLock(resolvedPackage.id, ownerId);
    };
    // Re-boot when package or session mode changes (learner mode switch).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [packageId, config.session.mode]);

  useEffect(() => {
    if (!controller) return;
    const voice = controller.getVoicePort();
    const offMic = voice.onLevel((l) => setMicLevel(l));
    const offRemote = voice.onRemoteLevel?.((l) => setAgentLevel(l));
    return () => {
      offMic();
      offRemote?.();
    };
  }, [controller]);

  useEffect(() => {
    if (!controller || gate !== "live" || controller.format !== "voice") return;
    if (config.voice.provider !== "browser") return;
    const voice = controller.getVoicePort();
    if (!(voice instanceof BrowserVoiceAdapter)) return;
    if (!config.apiBaseUrl && !props.speechToText && !props.textToSpeech) return;

    const ac = new AbortController();
    const stt =
      props.speechToText ??
      new HttpSpeechToText(
        config.apiBaseUrl,
        config.voice.stt.path,
        config.auth.token,
        config.voice.stt.provider,
        () => loadByokVendors(),
      );
    const tts =
      props.textToSpeech ??
      new HttpTextToSpeech(
        config.apiBaseUrl,
        config.voice.tts.path,
        config.auth.token,
        config.voice.tts.provider,
        config.voice.tts.voiceId,
        () => loadByokVendors(),
      );
    setPortLanguage(stt, sessionLocale);
    setPortLanguage(tts, sessionLocale);
    sttRef.current = stt;
    ttsRef.current = tts;

    void runVoiceSession({
      controller,
      voice,
      stt,
      tts,
      isMuted: () => mutedRef.current,
      signal: ac.signal,
      didntCatchMessage: t(sessionLocale, "voice.didntCatch"),
      ttsOpenFailMessage: t(sessionLocale, "voice.ttsOpenFail"),
      ttsReplyFailMessage: t(sessionLocale, "voice.ttsReplyFail"),
      ui: {
        setOrbState: (s) => setOrbState(s),
        setAgentLine,
        setUserLine,
        setAudioHint,
      },
    }).catch((err) => {
      if (ac.signal.aborted) return;
      enterVoiceDiagnose(controller, err, true);
    });

    return () => {
      ac.abort();
      sttRef.current = null;
      ttsRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller, gate]);

  const enterVoiceDiagnose = (
    ctrl: SessionController,
    err: unknown,
    disconnect = false,
  ) => {
    const d = diagnoseVoiceError(err);
    setDiagnosis(d);
    setSettingsOpen(false);
    ctrl.reportVoiceError(d.code, d.title, true);
    if (disconnect) void ctrl.getVoicePort().disconnect();
    setGate("diagnose");
  };

  const applyDeviceLists = (
    ins: MediaDeviceInfoLike[],
    outs: MediaDeviceInfoLike[],
  ) => {
    setInputs(ins);
    setOutputs(outs);
    if (ins[0]) setInputId((prev) => prev ?? ins[0]!.deviceId);
    if (outs[0]) setOutputId((prev) => prev ?? outs[0]!.deviceId);
  };

  const assertMicsAvailable = async (ctrl: SessionController = controller!) => {
    if (!ctrl || ctrl.format !== "voice") return true;
    try {
      const voice = ctrl.getVoicePort();
      const ins = await ensureAudioInputsAvailable(() => voice.listAudioInputs());
      const outs = await voice.listAudioOutputs();
      applyDeviceLists(ins, outs);
      return true;
    } catch (err) {
      enterVoiceDiagnose(ctrl, err, true);
      return false;
    }
  };

  const startVoicePathFor = async (ctrl: SessionController) => {
    try {
      const voice = ctrl.getVoicePort();
      const ins = await ensureAudioInputsAvailable(() => voice.listAudioInputs());
      const outs = await voice.listAudioOutputs();
      applyDeviceLists(ins, outs);

      if (config.voice.provider === "browser") {
        await voice.connect({
          session: {
            sessionId: ctrl.sessionId,
            attemptId: ctrl.attemptId,
            packageId: ctrl.pkg.id,
          },
          provider: "browser",
          connection: {},
        });
      }

      if (config.apiBaseUrl) {
        const byok = loadByokVendors();
        const vendorStatus = await fetchVendorStatus(config.apiBaseUrl);
        const covered = speechReadyWithByok(
          config.voice.stt.provider,
          config.voice.tts.provider,
          vendorStatus,
          byok,
        );
        if (!covered) {
          const qs = new URLSearchParams({
            stt: config.voice.stt.provider,
            tts: config.voice.tts.provider,
          });
          const ready = await fetch(`${config.apiBaseUrl}/api/speech/ready?${qs}`);
          if (!ready.ok) {
            const body = (await ready.json().catch(() => ({}))) as { error?: string };
            throw Object.assign(new Error(body.error ?? "Speech providers not ready"), {
              code: "VOICE_SESSION_FAILED",
            });
          }
        }
      }

      ctrl.completeVoiceDevices();
      setGate("briefing");
    } catch (err) {
      enterVoiceDiagnose(ctrl, err, true);
    }
  };

  const startVoicePath = async () => {
    if (!controller) return;
    await startVoicePathFor(controller);
  };

  useEffect(() => {
    if (!controller || gate !== "live" || controller.format !== "voice") return;
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.addEventListener) return;

    const onDeviceChange = () => {
      void assertMicsAvailable(controller);
    };
    navigator.mediaDevices.addEventListener("devicechange", onDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener("devicechange", onDeviceChange);
    };
    // assertMicsAvailable closes over latest controller/gate via this effect's deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controller, gate]);

  const handleLocaleChange = (next: SupportedLocale) => {
    if (config.localeLocked) return;
    if (next === sessionLocale) return;
    saveSettingsLocale(config.session.persistKeyPrefix, next);
    setSettingsLocale(next);
    // Keep attempt sticky in sync when present; only clear when attempt finishes.
    setAttemptLocale((prev) => (prev != null ? next : prev));
    localeJustChangedRef.current = true;
    const ctrl = controllerRef.current;
    if (ctrl) ctrl.setLocale(next);
    const conversation = conversationRef.current;
    if (conversation instanceof HttpStreamingConversationAdapter) {
      conversation.setLocale(next, true);
    }
    setPortLanguage(sttRef.current, next);
    setPortLanguage(ttsRef.current, next);
    props.onLocaleChange?.(next);
  };

  const withLocale = (node: ReactNode) => (
    <LocaleProvider
      locale={sessionLocale}
      localeLocked={Boolean(config.localeLocked)}
      setLocale={handleLocaleChange}
    >
      {node}
    </LocaleProvider>
  );

  if (gate === "fatal") {
    return withLocale(
      <div className="rp-root">
        <div className="rp-scene">
          <div className="rp-card">
            <h2 className="rp-heading-with-icon">
              <RpIcon icon={icons.warning} size={28} />
              <span>This exercise is misconfigured</span>
            </h2>
            <p className="rp-error-code">PACKAGE_INVALID / AUTH</p>
            <p>{fatal ?? t(sessionLocale, "gate.packageLoadFailed")}</p>
          </div>
        </div>
      </div>,
    );
  }

  if (gate === "tab") {
    return withLocale(
      <div className="rp-root">
        <div className="rp-scene">
          <div className="rp-card">
            <h2 className="rp-heading-with-icon">
              <RpIcon icon={icons.locked} size={28} />
              <span>Already open in another tab</span>
            </h2>
            <p>{t(sessionLocale, "gate.tabBlocked")}</p>
            <div className="rp-actions">
              <button
                type="button"
                className="rp-btn-primary rp-btn"
                onClick={() => {
                  if (!(resolvedPackage instanceof Error)) {
                    forceTakeOverTabLock(resolvedPackage.id, ownerId);
                    window.location.reload();
                  }
                }}
              >
                {t(sessionLocale, "gate.takeOver")}
              </button>
              <button
                type="button"
                className="rp-btn"
                onClick={() => {
                  if (!(resolvedPackage instanceof Error)) {
                    clearSession(config.session.persistKeyPrefix, resolvedPackage.id);
                    setAttemptLocale(null);
                    forceTakeOverTabLock(resolvedPackage.id, ownerId);
                    window.location.reload();
                  }
                }}
              >
                {t(sessionLocale, "gate.startNewAttempt")}
              </button>
            </div>
            {tabBlocked ? null : null}
          </div>
        </div>
      </div>,
    );
  }

  if (!controller) {
    return withLocale(
      <div className="rp-root">
        <div className="rp-scene">
          <p className="rp-state-label">
            <RpIcon icon={icons.hourglass} size={18} />
            <span>{t(sessionLocale, "common.loading")}</span>
          </p>
        </div>
      </div>,
    );
  }

  if (gate === "format") {
    return withLocale(
      <div className="rp-root">
        <div className="rp-scene">
          <div className="rp-card">
            <h2>{t(sessionLocale, "gate.chooseFormat")}</h2>
            <div className="rp-actions">
              <button
                type="button"
                className="rp-btn-primary rp-btn"
                onClick={() => {
                  rememberFormat("chat");
                  controller.selectFormat("chat");
                  setGate("briefing");
                }}
              >
                <RpIcon icon={icons.chat} size={20} />
                {t(sessionLocale, "gate.formatChat")}
              </button>
              <button
                type="button"
                className="rp-btn"
                onClick={() => {
                  rememberFormat("voice");
                  controller.selectFormat("voice");
                  setGate("devices");
                  void startVoicePath();
                }}
              >
                <RpIcon icon={icons.voice} size={20} />
                {t(sessionLocale, "gate.formatVoice")}
              </button>
            </div>
          </div>
        </div>
      </div>,
    );
  }

  if (gate === "diagnose" && diagnosis) {
    return withLocale(
      <div className="rp-root" style={{ position: "relative" }}>
        <DiagnosePanel
          diagnosis={diagnosis}
          onRetry={() => {
            setDiagnosis(null);
            setGate("devices");
            void startVoicePath();
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onContinueChat={() => {
            void controller.getVoicePort().disconnect();
            rememberFormat("chat");
            controller.fallbackToChat();
            setGate("briefing");
          }}
        />
        <CallSettings
          open={settingsOpen}
          apiBaseUrl={config.apiBaseUrl}
          sttProvider={config.voice.stt.provider}
          ttsProvider={config.voice.tts.provider}
          showDevices={false}
          locale={sessionLocale}
          localeLocked={config.localeLocked}
          onLocaleChange={handleLocaleChange}
          onClose={() => setSettingsOpen(false)}
        />
      </div>,
    );
  }

  if (gate === "devices") {
    return withLocale(
      <div className="rp-root">
        <div className="rp-scene">
          <div className="rp-card">
            <h2 className="rp-heading-with-icon">
              <RpIcon icon={icons.micCheck} size={28} />
              <span>{t(sessionLocale, "gate.checkingMic")}</span>
            </h2>
            <div className="rp-actions">
              <button type="button" className="rp-btn" onClick={() => void startVoicePath()}>
                <RpIcon icon={icons.refresh} size={16} />
                {t(sessionLocale, "common.retry")}
              </button>
            </div>
          </div>
        </div>
      </div>,
    );
  }

  if (gate === "briefing") {
    const npc = controller.pkg.characters[0];
    const modeCopy = getSessionModeCopy(config.session.mode, sessionLocale);
    const briefingDisplay = displayFromSessionPackage(
      controller.pkg,
      sessionLocale,
    );
    const canSwitchMode = !modeLocked && typeof handleModeChange === "function";
    return withLocale(
      <div className="rp-root">
        <div className="rp-scene">
          <div className="rp-card">
            <div
              className={`rp-mode-alert ${modeCopy.isAssessment ? "rp-mode-alert-assessment" : "rp-mode-alert-practice"}`}
              role={canSwitchMode ? "group" : "status"}
              aria-label={canSwitchMode ? t(sessionLocale, "mode.sessionMode") : undefined}
            >
              <div className="rp-mode-alert-title">
                <RpIcon icon={modeCopy.isAssessment ? icons.evaluates : icons.practice} size={18} />
                <span>{modeCopy.label}</span>
              </div>
              {canSwitchMode && handleModeChange ? (
                <>
                  <SessionModeSwitch mode={config.session.mode} onModeChange={handleModeChange} />
                  <p>{modeCopy.summary}</p>
                  <p className="rp-mode-switch-note">
                    {t(sessionLocale, "mode.switchRestarts")}
                  </p>
                </>
              ) : (
                <p>{modeCopy.summary}</p>
              )}
            </div>
            <h2>{briefingDisplay.title}</h2>
            <p>{briefingDisplay.context}</p>
            {npc ? (
              <p>
                You will speak with <strong>{npc.name}</strong> ({npc.role}).
              </p>
            ) : null}
            <div className="rp-label-with-icon rp-reminder-label">
              <RpIcon icon={icons.goals} size={16} />
              <span>{t(sessionLocale, "exercise.goals")}</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: "1.1rem", color: "var(--rp-muted)" }}>
              {briefingDisplay.goals.map((g) => (
                <li key={g}>{g}</li>
              ))}
            </ul>
            <p>
              You are the AE. After you start, {npc?.name ?? "the buyer"} will open the call —
              then it is your turn to respond.
            </p>
            <div className="rp-actions">
              <button
                type="button"
                className="rp-btn-primary rp-btn"
                onClick={() => {
                  void controller.start().then(() => {
                    const snap = controller.getTranscript();
                    setMessages(snap);
                    setCompletedCheckpoints(
                      controller.getSnapshot().completedCheckpoints,
                    );
                    setLearnerCue(
                      controller.pkg.opening?.learnerCue ??
                        briefingDisplay.learnerCue,
                    );
                    const nextHint = controller.getAvailableHint();
                    setAvailableHint(nextHint);
                    setHintRevealed(
                      nextHint ? controller.isHintRevealed(nextHint.hintId) : false,
                    );
                    setHintCollapsed(
                      nextHint ? controller.isHintCollapsed(nextHint.hintId) : false,
                    );
                    const firstNpc = snap.find((m) => m.role === "npc");
                    if (firstNpc) setAgentLine(firstNpc.text);
                    setOrbState(controller.format === "voice" ? "listening" : "idle");
                    setGate("live");
                  });
                }}
              >
                <RpIcon icon={icons.voice} size={18} />
                {t(sessionLocale, "gate.startCall")}
              </button>
            </div>
          </div>
        </div>
      </div>,
    );
  }

  if (gate === "scoring" || gate === "results") {
    const allowRetake =
      config.ui.allowRetake ||
      (isLocalHostTesting() && config.session.mode !== "assessment");
    const phase =
      gradingSkipped ? "results"
      : gradingFailed ? "failed"
      : gate === "scoring" ? "scoring"
      : "results";
    const resultsDisplay = displayFromSessionPackage(
      controller.pkg,
      sessionLocale,
    );
    return withLocale(
      <ResultsScene
        pkg={controller.pkg}
        display={resultsDisplay}
        result={result}
        dripCriteria={dripCriteria}
        phase={phase}
        mode={config.session.mode}
        endReason={endReason}
        gradingFailed={gradingFailed}
        gradingSkipped={gradingSkipped}
        allowRetake={Boolean(allowRetake)}
        sessionId={controller.sessionId}
        attemptId={controller.attemptId}
        format={controller.format}
        messages={messages.length > 0 ? messages : controller.getTranscript()}
        apiBaseUrl={config.apiBaseUrl || undefined}
        onRetryGrading={() => {
          setGradingFailed(false);
          setGradingSkipped(false);
          setDripCriteria([]);
          setResult(null);
          setGate("scoring");
          void controller
            .retryFinalScoring()
            .then((r) => {
              setResult(r);
              setGradingFailed(false);
              setGradingSkipped(false);
              setGate("results");
            })
            .catch((err: unknown) => {
              if (err instanceof ScoringSkippedError) {
                setGradingSkipped(true);
                setGradingFailed(false);
                setResult(null);
                if (config.storage === "local") {
                  clearSession(config.session.persistKeyPrefix, controller.pkg.id);
                }
                setGate("results");
                return;
              }
              setGradingFailed(true);
              setGradingSkipped(false);
              setGate("results");
            });
        }}
        onRetake={() => {
          controller.acknowledge();
          setAttemptLocale(null);
          if (config.storage === "local") {
            clearSession(config.session.persistKeyPrefix, controller.pkg.id);
          }
          window.location.reload();
        }}
        onDone={() => {
          controller.acknowledge();
          setAttemptLocale(null);
          if (config.storage === "local") {
            clearSession(config.session.persistKeyPrefix, controller.pkg.id);
          }
          setGate("done");
        }}
      />,
    );
  }

  if (gate === "done") {
    const youLabel = t(sessionLocale, "common.you");
    const thanksName = learnerName && learnerName !== youLabel && learnerName !== "You"
      ? learnerName
      : null;
    return withLocale(
      <div className="rp-root">
        <div className="rp-scene">
          <div className="rp-card rp-thanks">
            <h2 className="rp-heading-with-icon">
              <RpIcon icon={icons.passed} size={28} />
              <span>
                {thanksName
                  ? t(sessionLocale, "gate.thanksNamed", { name: thanksName })
                  : t(sessionLocale, "gate.thanks")}
              </span>
            </h2>
            <p>You can close this window. Your attempt is complete.</p>
            <div className="rp-actions">
              {(config.ui.allowRetake ||
                (isLocalHostTesting() && config.session.mode !== "assessment")) &&
              controller ? (
                <button
                  type="button"
                  className="rp-btn"
                  onClick={() => {
                    setAttemptLocale(null);
                    if (config.storage === "local") {
                      clearSession(config.session.persistKeyPrefix, controller.pkg.id);
                    }
                    window.location.reload();
                  }}
                >
                  <RpIcon icon={icons.refresh} size={16} />
                  {t(sessionLocale, "results.retake")}
                </button>
              ) : null}
              {props.onChangeExercise ? (
                <button type="button" className="rp-btn" onClick={props.onChangeExercise}>
                  <RpIcon icon={icons.changeExercise} size={16} />
                  {t(sessionLocale, "exercise.change")}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>,
    );
  }

  const endCall = async () => {
    setEndReason(controller.getSessionEndReason() ?? "manual");
    setDripCriteria([]);
    setResult(null);
    setGradingFailed(false);
    setGradingSkipped(false);
    setGate("scoring");
    try {
      await controller.getVoicePort().disconnect();
    } catch {
      // Voice cleanup must not look like a grading failure.
    }
    try {
      const r = await controller.endConversation();
      setResult(r);
      setGradingFailed(false);
      setGradingSkipped(false);
      setGate("results");
    } catch (err: unknown) {
      if (err instanceof ScoringSkippedError) {
        setGradingSkipped(true);
        setGradingFailed(false);
        setResult(null);
        if (config.storage === "local") {
          clearSession(config.session.persistKeyPrefix, controller.pkg.id);
        }
        setGate("results");
        return;
      }
      setGate("results");
      setGradingFailed(true);
      setGradingSkipped(false);
      setResult(null);
    }
  };

  const npc = controller.pkg.characters[0];
  const npcName = npc?.name ?? "Counterpart";
  const npcRole = npc?.role;

  const revealAvailableHint = () => {
    const shown = controller.revealHint(availableHint?.hintId);
    if (shown) {
      setAvailableHint(shown);
      setHintRevealed(true);
      setHintCollapsed(false);
      if (config.storage === "local") {
        saveSession(config.session.persistKeyPrefix, controller.getSnapshot());
      }
    }
  };

  const hintRevealControl =
    config.ui.showHints ? (
      <HintPanel
        variant={controller.format === "voice" ? "strip" : "help"}
        available={availableHint}
        revealed={hintOpen}
        onReveal={revealAvailableHint}
      />
    ) : null;

  return withLocale(
    <div className="rp-root" style={{ position: "relative" }}>
      <div className="rp-live-shell">
        {config.ui.showExerciseReminder ? (
          <ExerciseReminder
            pkg={controller.pkg}
            mode={config.session.mode}
            modeLocked={modeLocked}
            onModeChange={handleModeChange}
            completedCheckpoints={completedCheckpoints}
            learnerCue={learnerCue}
            onChangeExercise={props.onChangeExercise}
            settingsOpen={settingsOpen}
            onOpenSettings={() => {
              if (settingsOpen) {
                setSettingsOpen(false);
                return;
              }
              if (controller.format === "voice") {
                void (async () => {
                  const ok = await assertMicsAvailable(controller);
                  if (ok) setSettingsOpen(true);
                })();
                return;
              }
              setSettingsOpen(true);
            }}
            stripAction={controller.format === "voice" ? hintRevealControl : null}
          />
        ) : null}
        {config.ui.showHints ? (
          <HintPanel
            variant="panel"
            available={availableHint}
            revealed={hintOpen}
            onReveal={() => undefined}
            onHide={() => {
              if (!availableHint) return;
              controller.collapseHint(availableHint.hintId);
              setHintCollapsed(true);
              if (config.storage === "local") {
                saveSession(
                  config.session.persistKeyPrefix,
                  controller.getSnapshot(),
                );
              }
            }}
          />
        ) : null}
        {controller.format === "voice" ? (
          <VoiceCallScene
            orbState={orbState}
            agentLevel={agentLevel}
            micLevel={micLevel}
            agentLine={agentLine}
            userLine={userLine}
            npcName={npcName}
            learnerName={learnerName}
            hint={audioHint}
            captionsOn={captionsOn}
            muted={muted}
            inputs={inputs}
            outputs={outputs}
            inputId={inputId}
            outputId={outputId}
            onMuteToggle={() => {
              const next = !muted;
              mutedRef.current = next;
              setMuted(next);
              void controller.getVoicePort().setMuted(next);
              setOrbState(next ? "muted" : "listening");
            }}
            onEnd={() => void endCall()}
            onToggleSettings={() => {
              if (settingsOpen) {
                setSettingsOpen(false);
                return;
              }
              void (async () => {
                const ok = await assertMicsAvailable(controller);
                if (ok) setSettingsOpen(true);
              })();
            }}
          />
        ) : (
          <ChatScene
            messages={messages}
            busy={busy}
            learnerCue={learnerCue}
            learnerName={learnerName}
            learnerAvatarUrl={learnerAvatarUrl}
            npcName={npcName}
            npcRole={npcRole}
            placeholder={`Respond to ${npcName} as the AE…`}
            composerHelp={controller.format === "chat" ? hintRevealControl : null}
            onSend={(text) => {
              setUserLine(text);
              if (userLineTimer.current) clearTimeout(userLineTimer.current);
              userLineTimer.current = setTimeout(() => setUserLine(""), 4000);
              setBusy(true);
              void controller.submitLearnerText(text).then(() => {
                setMessages(controller.getTranscript());
                setBusy(false);
                if (config.storage === "local") {
                  saveSession(config.session.persistKeyPrefix, controller.getSnapshot());
                }
              });
            }}
            onEnd={() => void endCall()}
          />
        )}
        <CallSettings
          open={settingsOpen}
          apiBaseUrl={config.apiBaseUrl}
          sttProvider={config.voice.stt.provider}
          ttsProvider={config.voice.tts.provider}
          showDevices={controller.format === "voice"}
          inputs={inputs}
          outputs={outputs}
          inputId={inputId}
          outputId={outputId}
          level={micLevel}
          captionsOn={captionsOn}
          allowCamera={config.ui.allowCamera}
          locale={sessionLocale}
          localeLocked={config.localeLocked}
          onLocaleChange={handleLocaleChange}
          onClose={() => setSettingsOpen(false)}
          onInputChange={(id) => {
            setInputId(id);
            void controller.getVoicePort().setAudioInput(id);
          }}
          onOutputChange={(id) => {
            setOutputId(id);
            void controller.getVoicePort().setAudioOutput?.(id);
          }}
          onCaptionsToggle={() => setCaptionsOn((v) => !v)}
        />
      </div>
    </div>,
  );
}

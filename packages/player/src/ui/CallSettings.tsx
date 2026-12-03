import { useEffect, useState } from "react";
import type { MediaDeviceInfoLike, SupportedLocale } from "@breatheco-de/roleplay-core";
import { useLocale } from "../i18n/LocaleContext.js";
import { RpIcon, icons } from "./icons.js";
import {
  clearByokVendors,
  loadByokVendors,
  resolveSpeechVendorMode,
  resolveTurnBrainMode,
  saveByokVendors,
  type ByokVendors,
  type VendorStatusResponse,
} from "../vendors/byokStore.js";

type Props = {
  open: boolean;
  apiBaseUrl?: string;
  sttProvider?: "deepgram" | "elevenlabs";
  ttsProvider?: "deepgram" | "elevenlabs";
  /** When false, hide mic/speaker/captions (chat-only settings). */
  showDevices?: boolean;
  inputs?: MediaDeviceInfoLike[];
  outputs?: MediaDeviceInfoLike[];
  inputId?: string;
  outputId?: string;
  level?: number;
  captionsOn?: boolean;
  allowCamera?: boolean;
  locale?: SupportedLocale;
  localeLocked?: boolean;
  onLocaleChange?: (locale: SupportedLocale) => void;
  onClose: () => void;
  onInputChange?: (id: string) => void;
  onOutputChange?: (id: string) => void;
  onCaptionsToggle?: () => void;
  onVendorsChange?: (vendors: ByokVendors) => void;
};

export function CallSettings({
  open,
  apiBaseUrl = "",
  sttProvider = "deepgram",
  ttsProvider = "elevenlabs",
  showDevices = true,
  inputs = [],
  outputs = [],
  inputId,
  outputId,
  level = 0,
  captionsOn = true,
  allowCamera = false,
  locale: localeProp,
  localeLocked: localeLockedProp,
  onLocaleChange,
  onClose,
  onInputChange,
  onOutputChange,
  onCaptionsToggle,
  onVendorsChange,
}: Props) {
  const { t, locale: ctxLocale, localeLocked: ctxLocked, setLocale } = useLocale();
  const locale = localeProp ?? ctxLocale;
  const localeLocked = localeLockedProp ?? ctxLocked;
  const changeLocale = onLocaleChange ?? setLocale;
  const [status, setStatus] = useState<VendorStatusResponse | null>(null);
  const [byok, setByok] = useState<ByokVendors>({});
  const [draftOrKey, setDraftOrKey] = useState("");
  const [draftOrModel, setDraftOrModel] = useState("");
  const [draftDgKey, setDraftDgKey] = useState("");
  const [draftElKey, setDraftElKey] = useState("");
  const [draftElVoice, setDraftElVoice] = useState("");
  const [savedFlash, setSavedFlash] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const loaded = loadByokVendors();
    setByok(loaded);
    setDraftOrKey(loaded.openrouter?.apiKey ?? "");
    setDraftOrModel(loaded.openrouter?.model ?? "");
    setDraftDgKey(loaded.deepgram?.apiKey ?? "");
    setDraftElKey(loaded.elevenlabs?.apiKey ?? "");
    setDraftElVoice(loaded.elevenlabs?.voiceId ?? "");
    if (!apiBaseUrl) {
      setStatus({
        openrouter: { configured: false },
        deepgram: { configured: false },
        elevenlabs: { configured: false },
      });
      return;
    }
    let cancelled = false;
    void fetch(`${apiBaseUrl.replace(/\/$/, "")}/api/vendors/status`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: VendorStatusResponse | null) => {
        if (cancelled) return;
        setStatus(
          json ?? {
            openrouter: { configured: false },
            deepgram: { configured: false },
            elevenlabs: { configured: false },
          },
        );
      })
      .catch(() => {
        if (!cancelled) {
          setStatus({
            openrouter: { configured: false },
            deepgram: { configured: false },
            elevenlabs: { configured: false },
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, apiBaseUrl]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const brain = resolveTurnBrainMode(status, byok);
  const dgMode = resolveSpeechVendorMode("deepgram", status, byok);
  const elMode = resolveSpeechVendorMode("elevenlabs", status, byok);

  const saveVendors = () => {
    const next: ByokVendors = {
      openrouter: {
        apiKey: draftOrKey.trim() || undefined,
        model: draftOrModel.trim() || undefined,
      },
      deepgram: { apiKey: draftDgKey.trim() || undefined },
      elevenlabs: {
        apiKey: draftElKey.trim() || undefined,
        voiceId: draftElVoice.trim() || undefined,
      },
    };
    saveByokVendors(next);
    const stored = loadByokVendors();
    setByok(stored);
    onVendorsChange?.(stored);
    setSavedFlash("Saved for this browser tab");
    window.setTimeout(() => setSavedFlash(null), 2000);
  };

  const clearVendors = () => {
    clearByokVendors();
    setByok({});
    setDraftOrKey("");
    setDraftOrModel("");
    setDraftDgKey("");
    setDraftElKey("");
    setDraftElVoice("");
    onVendorsChange?.({});
    setSavedFlash("Cleared browser keys");
    window.setTimeout(() => setSavedFlash(null), 2000);
  };

  return (
    <div
      className="rp-details-page rp-settings-page"
      role="dialog"
      aria-modal="true"
      aria-label={t("settings.title")}
    >
      <header className="rp-details-header">
        <h2 className="rp-details-heading rp-label-with-icon">
          <RpIcon icon={icons.settings} size={18} />
          <span>{t("common.settings")}</span>
        </h2>
        <button
          type="button"
          className="rp-btn rp-details-close"
          onClick={onClose}
          aria-label={t("common.close")}
        >
          <RpIcon icon={icons.x} size={16} />
          {t("common.close")}
        </button>
      </header>

      <div className="rp-details-body">
        {!localeLocked ? (
          <label>
            {t("common.language")}
            <select
              value={locale}
              onChange={(e) => changeLocale(e.target.value as SupportedLocale)}
            >
              <option value="en">{t("common.english")}</option>
              <option value="es">{t("common.spanish")}</option>
            </select>
            <span className="rp-vendor-hint">{t("settings.languageHint")}</span>
          </label>
        ) : (
          <p className="rp-vendor-hint">{t("settings.languageLocked")}</p>
        )}

        <section className="rp-vendors-section">
          <div className="rp-reminder-label rp-label-with-icon">
            <RpIcon icon={icons.lightBulb} size={14} />
            <span>Vendors</span>
          </div>

          <div
            className={`rp-vendor-status ${brain === "stub" ? "rp-vendor-status-warn" : "rp-vendor-status-ok"}`}
            role="status"
          >
            {brain === "stub"
              ? "Keyword stub active — replies are canned until you add an OpenRouter key."
              : brain === "llm-server"
                ? "LLM active via OpenRouter (server env)."
                : "LLM active via OpenRouter (this browser)."}
          </div>

          <div className="rp-vendor-status-row" role="status">
            <span className={dgMode === "missing" ? "rp-vendor-status-warn" : "rp-vendor-status-ok"}>
              {dgMode === "missing"
                ? "Deepgram missing"
                : dgMode === "server"
                  ? "Deepgram ready (server env)"
                  : "Deepgram ready (this browser)"}
            </span>
            <span className={elMode === "missing" ? "rp-vendor-status-warn" : "rp-vendor-status-ok"}>
              {elMode === "missing"
                ? "ElevenLabs missing"
                : elMode === "server"
                  ? "ElevenLabs ready (server env)"
                  : "ElevenLabs ready (this browser)"}
            </span>
          </div>

          <p className="rp-vendor-hint">
            Needed for voice based on config: STT={sttProvider}, TTS={ttsProvider}. Keys stay in this
            browser tab only.
          </p>

          {!status?.openrouter.configured ? (
            <>
              <label>
                OpenRouter API key
                <input
                  type="password"
                  autoComplete="off"
                  value={draftOrKey}
                  onChange={(e) => setDraftOrKey(e.target.value)}
                  placeholder="sk-or-…"
                />
              </label>
              <label>
                OpenRouter model (optional)
                <input
                  type="text"
                  value={draftOrModel}
                  onChange={(e) => setDraftOrModel(e.target.value)}
                  placeholder={status?.openrouter.model || "openai/gpt-4o-mini"}
                />
              </label>
            </>
          ) : null}

          {!status?.deepgram.configured ? (
            <label>
              Deepgram API key
              <input
                type="password"
                autoComplete="off"
                value={draftDgKey}
                onChange={(e) => setDraftDgKey(e.target.value)}
                placeholder="Deepgram key"
              />
            </label>
          ) : null}

          {!status?.elevenlabs.configured ? (
            <>
              <label>
                ElevenLabs API key
                <input
                  type="password"
                  autoComplete="off"
                  value={draftElKey}
                  onChange={(e) => setDraftElKey(e.target.value)}
                  placeholder="ElevenLabs key"
                />
              </label>
              <label>
                ElevenLabs voice id (optional)
                <input
                  type="text"
                  value={draftElVoice}
                  onChange={(e) => setDraftElVoice(e.target.value)}
                  placeholder="voice id"
                />
              </label>
            </>
          ) : null}

          {!status?.openrouter.configured ||
          !status?.deepgram.configured ||
          !status?.elevenlabs.configured ? (
            <div className="rp-actions">
              <button type="button" className="rp-btn rp-btn-primary" onClick={saveVendors}>
                Save keys
              </button>
              <button type="button" className="rp-btn" onClick={clearVendors}>
                Clear
              </button>
            </div>
          ) : null}
          {savedFlash ? <p className="rp-vendor-hint">{savedFlash}</p> : null}
        </section>

        {showDevices ? (
          <section className="rp-settings-devices">
            <label>
              <span className="rp-label-with-icon">
                <RpIcon icon={icons.mic} size={14} />
                <span>{t("settings.microphone")}</span>
              </span>
              <select value={inputId} onChange={(e) => onInputChange?.(e.target.value)}>
                {inputs.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>
            <div className="rp-meter" aria-hidden>
              <span style={{ ["--rp-level" as string]: `${Math.round(level * 100)}%` }} />
            </div>
            {outputs.length > 0 && (
              <label>
                <span className="rp-label-with-icon">
                  <RpIcon icon={icons.speaker} size={14} />
                  <span>{t("settings.speaker")}</span>
                </span>
                <select value={outputId} onChange={(e) => onOutputChange?.(e.target.value)}>
                  {outputs.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="rp-settings-inline-label">
              <input
                type="checkbox"
                checked={captionsOn}
                onChange={() => onCaptionsToggle?.()}
              />
              <span className="rp-label-with-icon">
                <RpIcon icon={icons.captions} size={14} />
                <span>{t("settings.captions")}</span>
              </span>
            </label>
            {allowCamera && (
              <p>Camera options will appear here when enabled for this deployment.</p>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}

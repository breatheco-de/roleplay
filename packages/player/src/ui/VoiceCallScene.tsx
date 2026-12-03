import type { MediaDeviceInfoLike } from "@breatheco-de/roleplay-core";
import { useLocale } from "../i18n/LocaleContext.js";
import { RpIcon, icons, type RpIconName } from "./icons.js";

export type OrbState = "idle" | "listening" | "thinking" | "speaking" | "muted" | "error";

const ORB_ICONS: Record<OrbState, RpIconName> = {
  idle: icons.idle,
  listening: icons.listening,
  thinking: icons.thinking,
  speaking: icons.speaking,
  muted: icons.mutedState,
  error: icons.errorState,
};

type Props = {
  orbState: OrbState;
  level: number;
  agentLine: string;
  userLine: string;
  hint?: string | null;
  captionsOn: boolean;
  muted: boolean;
  inputs: MediaDeviceInfoLike[];
  outputs: MediaDeviceInfoLike[];
  inputId?: string;
  outputId?: string;
  onMuteToggle: () => void;
  onEnd: () => void;
  onToggleSettings: () => void;
};

export function VoiceCallScene({
  orbState,
  level,
  agentLine,
  userLine,
  hint,
  captionsOn,
  muted,
  onMuteToggle,
  onEnd,
  onToggleSettings,
}: Props) {
  const { t } = useLocale();
  const scale = 1 + Math.min(0.35, level * 0.5);
  const displayState: OrbState = muted ? "muted" : orbState;
  return (
    <div className="rp-voice-stage">
      <div
        className="rp-orb"
        data-state={displayState}
        style={{ ["--rp-orb-scale" as string]: String(scale) }}
        aria-label={`Call status: ${orbState}`}
      />
      <div className="rp-state-label">
        <RpIcon icon={ORB_ICONS[displayState]} size={18} />
        <span>{displayState}</span>
      </div>
      {hint ? <p className="rp-audio-hint">{hint}</p> : null}
      {captionsOn && (
        <div className="rp-captions">
          {agentLine ? (
            <div className="rp-caption-agent">
              {t("voice.themPrefix")} {agentLine}
            </div>
          ) : null}
          {userLine ? (
            <div className="rp-caption-you">
              {t("voice.youPrefix")} {userLine}
            </div>
          ) : null}
        </div>
      )}
      <div className="rp-ghost-bar">
        <button type="button" className="rp-btn" onClick={onMuteToggle}>
          <RpIcon icon={muted ? icons.micOff : icons.mic} size={16} />
          {muted ? t("voice.unmute") : t("voice.mute")}
        </button>
        <button type="button" className="rp-btn" onClick={onToggleSettings}>
          <RpIcon icon={icons.settings} size={16} />
          {t("common.settings")}
        </button>
        <button type="button" className="rp-btn rp-btn-danger" onClick={onEnd}>
          <RpIcon icon={icons.phoneOff} size={16} />
          {t("voice.end")}
        </button>
      </div>
    </div>
  );
}

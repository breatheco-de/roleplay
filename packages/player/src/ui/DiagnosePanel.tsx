import { useLocale } from "../i18n/LocaleContext.js";
import type { VoiceDiagnosis } from "../voice/diagnose.js";
import { RpIcon, icons } from "./icons.js";

type Props = {
  diagnosis: VoiceDiagnosis;
  onRetry: () => void;
  onOpenSettings: () => void;
  onContinueChat: () => void;
};

export function DiagnosePanel({ diagnosis, onRetry, onOpenSettings, onContinueChat }: Props) {
  const { t } = useLocale();
  return (
    <div className="rp-scene">
      <div className="rp-card">
        <h2 className="rp-heading-with-icon">
          <RpIcon icon={icons.warning} size={28} />
          <span>{diagnosis.title}</span>
        </h2>
        <p className="rp-error-code">{diagnosis.code}</p>
        <ol style={{ margin: 0, paddingLeft: "1.2rem", color: "var(--rp-muted)" }}>
          {diagnosis.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className="rp-actions">
          <button type="button" className="rp-btn-primary rp-btn" onClick={onRetry}>
            <RpIcon icon={icons.refresh} size={16} />
            {t("diagnose.retry")}
          </button>
          <button type="button" className="rp-btn" onClick={onOpenSettings}>
            <RpIcon icon={icons.settings} size={16} />
            {t("diagnose.settings")}
          </button>
          <button type="button" className="rp-btn" onClick={onContinueChat}>
            <RpIcon icon={icons.messageSquare} size={16} />
            {t("diagnose.continueAnyway")}
          </button>
        </div>
      </div>
    </div>
  );
}

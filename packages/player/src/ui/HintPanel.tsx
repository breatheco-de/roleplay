import { useLocale } from "../i18n/LocaleContext.js";
import { RpIcon, icons } from "./icons.js";

type Props = {
  /** When set and not yet revealed, show “Need a hint”. */
  available: { hintId: string; text: string } | null;
  revealed: boolean;
  onReveal: () => void;
  /** Collapse the open panel back to the reveal control. */
  onHide?: () => void;
  /**
   * - `panel`: revealed hint body
   * - `help`: quiet text under the chat composer
   * - `strip`: compact control in the reminder strip (voice)
   */
  variant?: "panel" | "help" | "strip";
};

/** On-demand checkpoint nudge — only rendered when hints are configured on. */
export function HintPanel({
  available,
  revealed,
  onReveal,
  onHide,
  variant = "panel",
}: Props) {
  const { t } = useLocale();
  if (!available) return null;

  if (variant === "help" || variant === "strip") {
    if (revealed) return null;
    if (variant === "help") {
      return (
        <button
          type="button"
          className="rp-hint-help"
          onClick={onReveal}
          title={t("hint.show")}
        >
          <RpIcon icon={icons.lightBulb} size={14} />
          {t("hint.show")}
        </button>
      );
    }
    return (
      <button
        type="button"
        className="rp-hint-strip-btn"
        onClick={onReveal}
        title={t("hint.show")}
        aria-label={t("hint.show")}
      >
        <RpIcon icon={icons.lightBulb} size={15} />
        <span>{t("hint.title")}</span>
      </button>
    );
  }

  if (!revealed) return null;

  return (
    <div className="rp-hint-panel rp-hint-panel-open">
      <div className="rp-hint-reveal" role="status">
        <span className="rp-hint-orb rp-hint-orb-lit" aria-hidden="true">
          <RpIcon icon={icons.lightBulb} size={18} />
        </span>
        <p className="rp-hint-text">{available.text}</p>
        {onHide ? (
          <button
            type="button"
            className="rp-hint-hide-btn"
            onClick={onHide}
            title={t("hint.hide")}
            aria-label={t("hint.hide")}
          >
            <RpIcon icon={icons.x} size={14} />
          </button>
        ) : null}
      </div>
    </div>
  );
}

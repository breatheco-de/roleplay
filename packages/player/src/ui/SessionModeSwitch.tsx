import { useLocale } from "../i18n/LocaleContext.js";
import { RpIcon, icons } from "./icons.js";
import { getSessionModeCopy, type SessionModeLabel } from "./modeCopy.js";

type Props = {
  mode: SessionModeLabel;
  onModeChange: (mode: SessionModeLabel) => void;
};

/** Practice / Assessment toggle used in briefing and the live mode popover. */
export function SessionModeSwitch({ mode, onModeChange }: Props) {
  const { locale, t } = useLocale();
  return (
    <div className="rp-mode-switch" role="group" aria-label={t("mode.chooseSessionMode")}>
      {(["practice", "assessment"] as const).map((option) => {
        const optionCopy = getSessionModeCopy(option, locale);
        const selected = option === mode;
        return (
          <button
            key={option}
            type="button"
            className={`rp-mode-switch-btn ${optionCopy.isAssessment ? "rp-mode-switch-assessment" : "rp-mode-switch-practice"}${selected ? " rp-mode-switch-selected" : ""}`}
            aria-pressed={selected}
            onClick={(e) => {
              e.stopPropagation();
              if (option === mode) return;
              onModeChange(option);
            }}
          >
            <RpIcon
              icon={optionCopy.isAssessment ? icons.evaluates : icons.practice}
              size={14}
            />
            <span>{optionCopy.label}</span>
          </button>
        );
      })}
    </div>
  );
}

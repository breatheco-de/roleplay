import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { RoleplayPackage, RubricCriterion } from "@breatheco-de/roleplay-core";
import { useLocale } from "../i18n/LocaleContext.js";
import { localizePackageForDisplay } from "../i18n/localizePackage.js";
import { LabelWithIcon, RpIcon, icons } from "./icons.js";
import { getSessionModeCopy, type SessionModeLabel } from "./modeCopy.js";
import { SessionModeSwitch } from "./SessionModeSwitch.js";

type Props = {
  pkg: RoleplayPackage;
  mode?: SessionModeLabel;
  /** When true, badge is info-only (host pinned mode). */
  modeLocked?: boolean;
  /** Called when the learner picks another mode (restarts the session). */
  onModeChange?: (mode: SessionModeLabel) => void;
  completedCheckpoints?: string[];
  learnerCue?: string;
  /** Compact control rendered left of the settings button (e.g. voice hint CTA). */
  stripAction?: ReactNode;
  /** When set, shows “Change exercise” on the strip (host-controlled). */
  onChangeExercise?: () => void;
  /** When set, shows a settings gear on the strip (e.g. voice call devices). */
  onOpenSettings?: () => void;
  /** Reflects whether call settings are open (for aria-expanded on the gear). */
  settingsOpen?: boolean;
};

function ModeBadge({
  mode,
  modeLocked = true,
  onModeChange,
}: {
  mode: SessionModeLabel;
  modeLocked?: boolean;
  onModeChange?: (mode: SessionModeLabel) => void;
}) {
  const { locale, t } = useLocale();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const popoverId = useId();
  const copy = getSessionModeCopy(mode, locale);
  const canSwitch = !modeLocked && typeof onModeChange === "function";

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div className="rp-mode-badge-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`rp-mode-badge ${copy.isAssessment ? "rp-mode-badge-assessment" : "rp-mode-badge-practice"}${open ? " rp-mode-badge-open" : ""}`}
        aria-expanded={open}
        aria-controls={popoverId}
        aria-label={t("mode.badgeAria", { label: copy.label })}
        title={t("mode.badgeAria", { label: copy.label })}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
      >
        <RpIcon icon={copy.isAssessment ? icons.evaluates : icons.practice} size={14} />
        <span>{copy.label}</span>
      </button>
      {open ? (
        <div
          className="rp-mode-popover"
          id={popoverId}
          role="dialog"
          aria-label={canSwitch ? t("mode.sessionMode") : t("mode.badgeAria", { label: copy.label })}
        >
          {canSwitch ? (
            <>
              <div className="rp-mode-popover-title">{t("mode.sessionMode")}</div>
              <SessionModeSwitch
                mode={mode}
                onModeChange={(next) => {
                  onModeChange?.(next);
                  setOpen(false);
                }}
              />
              <p>{copy.summary}</p>
              <p className="rp-mode-switch-note">{t("mode.switchRestarts")}</p>
            </>
          ) : (
            <>
              <div className="rp-mode-popover-title">{copy.label}</div>
              <p>{copy.summary}</p>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function CriterionChip({
  criterion,
  name,
  description,
}: {
  criterion: RubricCriterion;
  name: string;
  description: string;
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const popoverId = useId();
  const sortedLevels = [...criterion.levels].sort((a, b) => a.score - b.score);
  const strong = sortedLevels[sortedLevels.length - 1];
  const weak = sortedLevels[0];

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  return (
    <div className="rp-chip-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`rp-chip rp-chip-btn${open ? " rp-chip-open" : ""}`}
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={() => setOpen((v) => !v)}
      >
        {name}
      </button>
      {open ? (
        <div className="rp-criterion-popover" id={popoverId} role="dialog" aria-label={name}>
          <div className="rp-criterion-popover-title">{name}</div>
          <p className="rp-criterion-popover-desc">{description}</p>
          {strong ? (
            <div className="rp-criterion-how">
              <LabelWithIcon icon={icons.howToNail}>How to nail it</LabelWithIcon>
              <p>{strong.description}</p>
            </div>
          ) : null}
          {weak && strong && weak.score !== strong.score ? (
            <div className="rp-criterion-avoid">
              <LabelWithIcon icon={icons.avoid}>Avoid</LabelWithIcon>
              <p>{weak.description}</p>
            </div>
          ) : null}
          {sortedLevels.length > 2 ? (
            <ul className="rp-criterion-levels">
              {sortedLevels.map((level) => (
                <li key={level.score}>
                  <span className="rp-criterion-score">{level.score}</span>
                  {level.description}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Strip + full-bleed details "page" (not a bottom drawer).
 * Covers the live session until Close (top-right) or Escape.
 */
export function ExerciseReminder({
  pkg,
  mode = "practice",
  modeLocked = true,
  onModeChange,
  completedCheckpoints = [],
  learnerCue,
  stripAction,
  onChangeExercise,
  onOpenSettings,
  settingsOpen = false,
}: Props) {
  const { locale, t } = useLocale();
  const display = localizePackageForDisplay(pkg, locale);
  const [open, setOpen] = useState(false);
  const goal = display.goals[0] ?? display.context.slice(0, 80);
  const criteria = pkg.rubric.criteria.slice(0, 8);
  const resolvedCue = learnerCue ?? display.learnerCue;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <div className="rp-reminder-strip">
        <div className="rp-reminder-strip-main">
          <div className="rp-reminder-exercise-card">
            <div className="rp-reminder-exercise-top">
              <div className="rp-reminder-title-row">
                <button
                  type="button"
                  className="rp-reminder-title"
                  onClick={() => setOpen(true)}
                  aria-expanded={open}
                  aria-label={`${t("exercise.details")}: ${display.title}`}
                  title={t("exercise.details")}
                >
                  {display.title}
                </button>
                {onChangeExercise ? (
                  <button
                    type="button"
                    className="rp-reminder-icon-btn rp-reminder-change"
                    onClick={onChangeExercise}
                    aria-label={t("exercise.change")}
                    title={t("exercise.change")}
                  >
                    <RpIcon icon={icons.changeExercise} size={14} />
                  </button>
                ) : null}
              </div>
              <ModeBadge mode={mode} modeLocked={modeLocked} onModeChange={onModeChange} />
            </div>
            <span className="rp-reminder-goal">{goal}</span>
          </div>
        </div>
        {stripAction ? <div className="rp-reminder-strip-action">{stripAction}</div> : null}
        {onOpenSettings ? (
          <button
            type="button"
            className="rp-reminder-icon-btn rp-reminder-settings"
            onClick={onOpenSettings}
            aria-expanded={settingsOpen}
            aria-label={t("common.openSettings")}
            title={t("common.settings")}
          >
            <RpIcon icon={icons.settings} size={16} />
          </button>
        ) : null}
      </div>

      {open ? (
        <div
          className="rp-details-page"
          role="dialog"
          aria-modal="true"
          aria-label={t("exercise.details")}
        >
          <header className="rp-details-header">
            <h2 className="rp-details-heading">{display.title}</h2>
            <button
              type="button"
              className="rp-btn rp-details-close"
              onClick={() => setOpen(false)}
              aria-label={t("common.close")}
            >
              <RpIcon icon={icons.x} size={16} />
              {t("common.close")}
            </button>
          </header>
          <div className="rp-details-body">
            <p className="rp-details-lead">{display.context}</p>

            <section>
              <LabelWithIcon icon={icons.goals}>{t("exercise.goals")}</LabelWithIcon>
              <ul>
                {display.goals.map((g) => (
                  <li key={g}>{g}</li>
                ))}
              </ul>
            </section>

            {display.constraints.length > 0 ? (
              <section>
                <LabelWithIcon icon={icons.constraints}>{t("exercise.constraints")}</LabelWithIcon>
                <ul>
                  {display.constraints.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section>
              <LabelWithIcon icon={icons.evaluates}>Evaluates</LabelWithIcon>
              <p className="rp-evaluates-hint">Tap a criterion to see what it measures and how to score well.</p>
              <div className="rp-chips">
                {criteria.map((criterion) => (
                  <CriterionChip
                    key={criterion.id}
                    criterion={criterion}
                    name={display.criterionName(criterion.id, criterion.name)}
                    description={display.criterionDescription(
                      criterion.id,
                      criterion.description,
                    )}
                  />
                ))}
              </div>
            </section>

            {pkg.checkpoints.length > 0 ? (
              <section>
                <LabelWithIcon icon={icons.checkpoints}>Checkpoints</LabelWithIcon>
                <ul className="rp-checkpoint-list">
                  {pkg.checkpoints.map((c) => (
                    <li key={c.id} className="rp-checkpoint-row">
                      {completedCheckpoints.includes(c.id) ? (
                        <RpIcon icon={icons.check} size={14} className="rp-icon rp-icon-ok" />
                      ) : (
                        <span className="rp-checkpoint-dot" aria-hidden />
                      )}
                      <span>
                        <strong>
                          {display.checkpointLabel(c.id, c.label)}
                        </strong>
                        {c.description
                          ? ` — ${display.checkpointDescription(c.id, c.description)}`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {resolvedCue ? (
              <section>
                <LabelWithIcon icon={icons.yourMove}>Your move</LabelWithIcon>
                <p>{resolvedCue}</p>
              </section>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}

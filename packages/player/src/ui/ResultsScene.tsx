import { useState } from "react";
import type {
  CriterionScore,
  RoleplayPackage,
  RubricResult,
  SessionEndReason,
  TranscriptMessage,
} from "@breatheco-de/roleplay-core";
import { useLocale } from "../i18n/LocaleContext.js";
import {
  localizePackageForDisplay,
  type LocalizedPackageDisplay,
} from "../i18n/localizePackage.js";
import { DownloadConversationMenu } from "./DownloadConversationMenu.js";
import { DebriefCoachPanel } from "./DebriefCoachPanel.js";
import { PassConfetti } from "./PassConfetti.js";
import { RpIcon, icons } from "./icons.js";

export type ResultsSceneProps = {
  pkg: RoleplayPackage;
  result: RubricResult | null;
  /** Progressive scores while grading (before final). */
  dripCriteria?: CriterionScore[];
  phase: "scoring" | "results" | "failed";
  mode: "practice" | "assessment";
  endReason: SessionEndReason | null;
  gradingFailed: boolean;
  /** Ended without enough progress — no score attempted. */
  gradingSkipped?: boolean;
  allowRetake: boolean;
  sessionId: string;
  attemptId: string;
  format?: "chat" | "voice";
  messages: TranscriptMessage[];
  apiBaseUrl?: string;
  /** Optional precomputed display helper; otherwise built via localizePackageForDisplay. */
  display?: LocalizedPackageDisplay;
  onRetryGrading: () => void;
  onRetake: () => void;
  onDone: () => void;
};

function excellentLevel(pkg: RoleplayPackage, id: string): string | undefined {
  const c = pkg.rubric.criteria.find((x) => x.id === id);
  if (!c?.levels.length) return undefined;
  const best = [...c.levels].sort((a, b) => b.score - a.score)[0];
  return best?.description;
}

/** For Spanish, prefer rationale as the visible level line. */
function visibleLevelLine(
  locale: string,
  scored: { levelDescription?: string; rationale?: string },
): string | undefined {
  if (locale === "es") {
    return scored.rationale || scored.levelDescription || undefined;
  }
  return scored.levelDescription;
}

export function ResultsScene(props: ResultsSceneProps) {
  const { locale, t } = useLocale();
  const display =
    props.display ?? localizePackageForDisplay(props.pkg, locale);
  const [debriefOpen, setDebriefOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const criterionName = (id: string): string => {
    const fallback = props.pkg.rubric.criteria.find((c) => c.id === id)?.name ?? id;
    return display.criterionName(id, fallback);
  };

  if (props.gradingSkipped && !props.result?.summary) {
    return (
      <div className="rp-root">
        <div className="rp-scene rp-scene-results">
          <div className="rp-results-page">
            <h2 className="rp-heading-with-icon">
              <RpIcon icon={icons.practice} size={28} />
              <span>{t("results.insufficientProgress")}</span>
            </h2>
            <p className="rp-results-lead">{t("results.insufficientProgressLead")}</p>
            {props.messages.length > 0 ? (
              <div className="rp-results-transcript-preview">
                <p className="rp-label-with-icon">
                  <RpIcon icon={icons.chat} size={16} />
                  <span>
                    {t("download.transcript")} ({props.messages.length})
                  </span>
                </p>
              </div>
            ) : null}
            <div className="rp-actions">
              <DownloadConversationMenu
                meta={{
                  sessionId: props.sessionId,
                  attemptId: props.attemptId,
                  packageId: props.pkg.id,
                  mode: props.mode,
                  format: props.format,
                }}
                transcript={props.messages}
                result={props.result}
              />
              {props.allowRetake ? (
                <button type="button" className="rp-btn-primary rp-btn" onClick={props.onRetake}>
                  <RpIcon icon={icons.refresh} size={16} />
                  {t("results.retake")}
                </button>
              ) : null}
              <button
                type="button"
                className={props.allowRetake ? "rp-btn" : "rp-btn-primary rp-btn"}
                onClick={props.onDone}
              >
                <RpIcon icon={icons.check} size={16} />
                {t("common.done")}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (props.phase === "failed" || (props.gradingFailed && !props.result?.summary)) {
    const isAssessment = props.mode === "assessment";
    return (
      <div className="rp-root">
        <div className="rp-scene rp-scene-results">
          <div className="rp-results-page">
            <h2 className="rp-heading-with-icon">
              <RpIcon icon={icons.practice} size={28} />
              <span>
                {isAssessment
                  ? t("results.scoringUnavailable")
                  : t("results.notGradedYet")}
              </span>
            </h2>
            <p className="rp-results-lead">
              {isAssessment
                ? t("results.scoringFailedAssessment")
                : t("results.scoringFailedPractice")}
            </p>
            {!isAssessment && props.messages.length > 0 ? (
              <div className="rp-results-transcript-preview">
                <p className="rp-label-with-icon">
                  <RpIcon icon={icons.chat} size={16} />
                  <span>
                    {t("download.transcript")} ({props.messages.length})
                  </span>
                </p>
              </div>
            ) : null}
            <div className="rp-actions">
              <button type="button" className="rp-btn-primary rp-btn" onClick={props.onRetryGrading}>
                <RpIcon icon={icons.refresh} size={16} />
                {t("results.retryGrading")}
              </button>
              <DownloadConversationMenu
                meta={{
                  sessionId: props.sessionId,
                  attemptId: props.attemptId,
                  packageId: props.pkg.id,
                  mode: props.mode,
                  format: props.format,
                }}
                transcript={props.messages}
                result={props.result}
              />
              {props.allowRetake ? (
                <button type="button" className="rp-btn" onClick={props.onRetake}>
                  <RpIcon icon={icons.refresh} size={16} />
                  {t("results.retake")}
                </button>
              ) : null}
              <button type="button" className="rp-btn" onClick={props.onDone}>
                <RpIcon icon={icons.check} size={16} />
                {t("common.done")}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (props.phase === "scoring") {
    const byId = new Map((props.dripCriteria ?? []).map((c) => [c.criterionId, c]));

    return (
      <div className="rp-root">
        <div className="rp-scene rp-scene-results">
          <div className="rp-results-page rp-results-scoring">
            <h2 className="rp-heading-with-icon">
              <RpIcon icon={icons.refresh} size={28} />
              <span>{t("results.scoring")}</span>
            </h2>
            <p className="rp-results-lead">{t("results.scoringLead")}</p>
            <ul className="rp-scorecard rp-results-scorecard">
              {props.pkg.rubric.criteria.map((c) => {
                const scored = byId.get(c.id);
                const levelLine = scored
                  ? visibleLevelLine(locale, scored)
                  : undefined;
                return (
                  <li key={c.id} className="rp-scorecard-row">
                    <div className="rp-scorecard-head">
                      <span className="rp-scorecard-name">
                        {display.criterionName(c.id, c.name)}
                      </span>
                      <span className="rp-scorecard-score">
                        {scored ? scored.score : "…"}
                      </span>
                    </div>
                    {levelLine ? (
                      <p className="rp-scorecard-level">{levelLine}</p>
                    ) : (
                      <p className="rp-scorecard-level rp-muted">{t("results.waiting")}</p>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  const result = props.result;
  if (!result) return null;

  const priorityName = result.priorityCriterionId
    ? criterionName(result.priorityCriterionId)
    : null;
  const passed = result.passed;

  return (
    <div className="rp-root rp-root-results" data-passed={passed ? "true" : "false"}>
      <PassConfetti active={passed} />
      <div className="rp-scene rp-scene-results">
        <div className="rp-results-page">
          <div className="rp-results-body">
            <header className="rp-results-hero">
              <h2 className="rp-heading-with-icon rp-results-title">
                <RpIcon icon={passed ? icons.passed : icons.practice} size={36} />
                <span>{passed ? t("results.passed") : t("results.keepPracticing")}</span>
              </h2>
              <p className="rp-results-overall">
                <span className="rp-results-overall-label">{t("results.totalScore")}</span>
                <span className="rp-results-overall-value">
                  {result.overall}
                  <span className="rp-muted">
                    {" "}
                    / {props.pkg.rubric.scaleMax}
                  </span>
                </span>
              </p>
              {result.summary ? <p className="rp-results-summary">{result.summary}</p> : null}
              {props.endReason === "time" ? (
                <p className="rp-end-reason">{t("results.timesUp")}</p>
              ) : null}
              {props.endReason === "turns" ? (
                <p className="rp-end-reason">{t("results.turnLimit")}</p>
              ) : null}
              {result.hintsEnabled ? (
                <p className="rp-hints-stamp">
                  <RpIcon icon={icons.lightBulb} size={16} />
                  <span>{t("results.hintsUsed")}</span>
                </p>
              ) : null}
            </header>

            <div className="rp-results-grid">
              <section className="rp-results-col">
                <div className="rp-focus-card">
                  {result.strengths.length > 0 ? (
                    <div className="rp-focus-block">
                      <h3>{t("results.strengths")}</h3>
                      <ul>
                        {result.strengths.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {priorityName ? (
                    <div className="rp-focus-block">
                      <h3>{t("results.focus")}</h3>
                      <p>{priorityName}</p>
                    </div>
                  ) : null}
                  {result.tryNext ? (
                    <div className="rp-focus-block">
                      <h3>{t("results.tryNext")}</h3>
                      <p>{result.tryNext}</p>
                    </div>
                  ) : null}
                </div>
              </section>

              <section className="rp-results-col">
                <h3 className="rp-scorecard-title">{t("results.behaviors")}</h3>
                <ul className="rp-scorecard rp-results-scorecard">
                  {result.criteria.map((c) => {
                    const name = criterionName(c.criterionId);
                    const open = expandedId === c.criterionId;
                    const excellent = excellentLevel(props.pkg, c.criterionId);
                    const levelLine = visibleLevelLine(locale, c);
                    return (
                      <li key={c.criterionId} className="rp-scorecard-row">
                        <div className="rp-scorecard-head">
                          <span className="rp-scorecard-name">{name}</span>
                          <span className="rp-scorecard-score">{c.score}</span>
                        </div>
                        {levelLine ? (
                          <p className="rp-scorecard-level">{levelLine}</p>
                        ) : null}
                        {locale !== "es" && c.rationale ? (
                          <p className="rp-scorecard-rationale">{c.rationale}</p>
                        ) : null}
                        {c.evidenceQuotes?.length ? (
                          <ul className="rp-evidence-quotes">
                            {c.evidenceQuotes.map((q) => (
                              <li key={q}>
                                <q>{q}</q>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        <button
                          type="button"
                          className="rp-btn-link"
                          onClick={() =>
                            setExpandedId(open ? null : c.criterionId)
                          }
                        >
                          {open ? t("results.hideDetails") : t("results.whatExcellent")}
                        </button>
                        {open ? (
                          <div className="rp-scorecard-extra">
                            {excellent ? <p>{excellent}</p> : null}
                            {c.improvement ? <p className="rp-improvement">{c.improvement}</p> : null}
                          </div>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            </div>

            {debriefOpen && props.apiBaseUrl ? (
              <DebriefCoachPanel
                apiBaseUrl={props.apiBaseUrl}
                pkg={props.pkg}
                result={result}
                transcript={props.messages}
                mode={props.mode}
                onClose={() => setDebriefOpen(false)}
              />
            ) : null}
          </div>

          <div className="rp-actions rp-results-actions">
            {props.gradingFailed ? (
              <button type="button" className="rp-btn" onClick={props.onRetryGrading}>
                <RpIcon icon={icons.refresh} size={16} />
                {t("results.retryGrading")}
              </button>
            ) : null}
            <DownloadConversationMenu
              meta={{
                sessionId: props.sessionId,
                attemptId: props.attemptId,
                packageId: props.pkg.id,
                mode: props.mode,
                format: props.format,
              }}
              transcript={props.messages}
              result={result}
            />
            {props.allowRetake ? (
              <button type="button" className="rp-btn" onClick={props.onRetake}>
                <RpIcon icon={icons.refresh} size={16} />
                {t("results.retake")}
              </button>
            ) : null}
            <button
              type="button"
              className="rp-btn"
              onClick={() => setDebriefOpen(true)}
              disabled={!result.summary}
            >
              <RpIcon icon={icons.chat} size={16} />
              {t("results.askCoach")}
            </button>
            <button type="button" className="rp-btn-primary rp-btn" onClick={props.onDone}>
              <RpIcon icon={icons.check} size={16} />
              {t("common.done")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

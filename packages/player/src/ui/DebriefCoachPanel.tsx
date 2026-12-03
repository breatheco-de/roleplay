import { useState } from "react";
import type {
  RoleplayPackage,
  RubricResult,
  TranscriptMessage,
} from "@breatheco-de/roleplay-core";
import { useLocale } from "../i18n/LocaleContext.js";
import type { MessageKey } from "../i18n/t.js";
import { loadByokVendors } from "../vendors/byokStore.js";
import { RpIcon, icons } from "./icons.js";

const STARTER_KEYS = [
  "debrief.starter1",
  "debrief.starter2",
  "debrief.starter3",
] as const satisfies readonly MessageKey[];

export type DebriefCoachPanelProps = {
  apiBaseUrl: string;
  pkg: RoleplayPackage;
  result: RubricResult;
  transcript: TranscriptMessage[];
  mode: "practice" | "assessment";
  onClose: () => void;
};

type Turn = { role: "user" | "assistant"; content: string };

export function DebriefCoachPanel(props: DebriefCoachPanelProps) {
  const { locale, t } = useLocale();
  const [history, setHistory] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setBusy(true);
    setError(null);
    const nextHistory = [...history, { role: "user" as const, content: message }];
    setHistory(nextHistory);
    setDraft("");
    try {
      const res = await fetch(`${props.apiBaseUrl.replace(/\/$/, "")}/api/debrief`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          package: props.pkg,
          result: props.result,
          transcript: props.transcript.map((turn) => ({ role: turn.role, text: turn.text })),
          sessionMode: props.mode,
          history: nextHistory.slice(0, -1),
          message,
          locale,
          vendors: loadByokVendors(),
        }),
      });
      const body = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !body.text) {
        throw new Error(body.error || `Debrief failed (${res.status})`);
      }
      setHistory((h) => [...h, { role: "assistant", content: body.text! }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Debrief failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rp-debrief-panel" role="dialog" aria-label={t("debrief.title")}>
      <div className="rp-debrief-header">
        <h3 className="rp-heading-with-icon">
          <RpIcon icon={icons.chat} size={20} />
          <span>{t("debrief.title")}</span>
        </h3>
        <button type="button" className="rp-btn" onClick={props.onClose}>
          {t("common.close")}
        </button>
      </div>
      <p className="rp-debrief-note">{t("debrief.note")}</p>
      <div className="rp-debrief-starters">
        {STARTER_KEYS.map((key) => {
          const label = t(key);
          return (
            <button
              key={key}
              type="button"
              className="rp-btn"
              disabled={busy}
              onClick={() => void send(label)}
            >
              {label}
            </button>
          );
        })}
      </div>
      <div className="rp-debrief-log">
        {history.map((turn, i) => (
          <div
            key={`${turn.role}-${i}`}
            className={
              turn.role === "user"
                ? "rp-debrief-msg rp-debrief-user"
                : "rp-debrief-msg rp-debrief-coach"
            }
          >
            {turn.content}
          </div>
        ))}
      </div>
      {error ? <p className="rp-debrief-error">{error}</p> : null}
      <form
        className="rp-debrief-composer"
        onSubmit={(e) => {
          e.preventDefault();
          void send(draft);
        }}
      >
        <input
          type="text"
          value={draft}
          disabled={busy}
          placeholder={t("debrief.placeholder")}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="rp-btn-primary rp-btn" disabled={busy || !draft.trim()}>
          {t("debrief.send")}
        </button>
      </form>
    </div>
  );
}
